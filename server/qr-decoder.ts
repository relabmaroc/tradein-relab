import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

interface QRDecodedData {
  d: string; // device
  t: number; // total tests
  p: number; // passed
  f: number; // failed
  s: number; // skipped
  r: number; // success rate
  ts: number; // timestamp
  l: string[]; // test list
}

interface DiagnosticReport {
  device: string;
  date: string;
  timestamp: number;
  summary: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    successRate: number;
  };
  tests: Array<{
    name: string;
    status: 'pass' | 'fail' | 'skip';
    icon: string;
  }>;
}

export async function decodeQRFromImage(imagePath: string): Promise<DiagnosticReport> {
  return new Promise((resolve, reject) => {
    const python = spawn('python3', ['-c', `
import sys
from pyzbar.pyzbar import decode
from PIL import Image
import json

try:
    img = Image.open("${imagePath}")
    results = decode(img)
    
    if not results:
        print(json.dumps({"error": "No QR code found"}))
        sys.exit(1)
    
    qr_data = results[0].data.decode('utf-8')
    print(qr_data)
except Exception as e:
    print(json.dumps({"error": str(e)}))
    sys.exit(1)
`]);

    let output = '';
    let errorOutput = '';

    python.stdout.on('data', (data) => {
      output += data.toString();
    });

    python.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    python.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`Python error: ${errorOutput}`));
      }

      try {
        const qrContent = output.trim();
        const jsonData = JSON.parse(qrContent) as QRDecodedData;

        // Parse tests from list format "TestName:status"
        const tests = jsonData.l.map((testStr) => {
          const [name, statusChar] = testStr.split(':');
          const statusMap: Record<string, 'pass' | 'fail' | 'skip'> = {
            'p': 'pass',
            'f': 'fail',
            's': 'skip'
          };
          const status = statusMap[statusChar] || 'skip';
          const iconMap: Record<string, string> = {
            'pass': '✅',
            'fail': '❌',
            'skip': '⏭️'
          };

          return {
            name,
            status,
            icon: iconMap[status]
          };
        });

        const report: DiagnosticReport = {
          device: jsonData.d,
          date: new Date(jsonData.ts * 1000).toLocaleString('fr-FR'),
          timestamp: jsonData.ts,
          summary: {
            total: jsonData.t,
            passed: jsonData.p,
            failed: jsonData.f,
            skipped: jsonData.s,
            successRate: jsonData.r
          },
          tests
        };

        resolve(report);
      } catch (error) {
        reject(new Error(`Failed to parse QR data: ${(error as Error).message}`));
      }
    });
  });
}
