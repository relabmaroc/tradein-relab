import nodemailer from 'nodemailer';

const GMAIL_USER = process.env.GMAIL_USER;
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD;
const FROM_EMAIL = GMAIL_USER || 'noreply@tradeinevaluation.com';
const APP_URL = process.env.APP_URL || process.env.REPLIT_DOMAINS?.split(',')[0]
  ? `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`
  : 'http://localhost:5000';

let transporter: nodemailer.Transporter | null = null;

if (GMAIL_USER && GMAIL_APP_PASSWORD) {
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: GMAIL_USER,
      pass: GMAIL_APP_PASSWORD,
    },
  });
  console.log('[Email] Gmail SMTP configured for:', GMAIL_USER);
} else {
  console.log('[Email] Gmail SMTP not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD secrets.');
}

export async function sendPasswordSetupEmail(
  email: string,
  username: string,
  token: string,
  shopName?: string
): Promise<boolean> {
  const setupUrl = `${APP_URL}/setup-password?token=${token}`;

  if (!transporter) {
    console.log('[Email] No email transport configured. Password setup URL (dev mode):', setupUrl);
    return false;
  }

  try {
    await transporter.sendMail({
      to: email,
      from: `"Trade-In Platform" <${FROM_EMAIL}>`,
      subject: `Configurez votre mot de passe - ${shopName || 'Trade-In Platform'}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 20px;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <div style="background-color: #1a1a2e; padding: 30px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 24px;">Bienvenue sur la plateforme</h1>
              ${shopName ? `<p style="color: #a0a0c0; margin: 10px 0 0 0;">${shopName}</p>` : ''}
            </div>
            <div style="padding: 40px 30px;">
              <p style="color: #333333; font-size: 16px; line-height: 1.6;">
                Bonjour <strong>${username}</strong>,
              </p>
              <p style="color: #555555; font-size: 15px; line-height: 1.6;">
                Un compte a été créé pour vous sur la plateforme de reprise d'appareils.
              </p>
              <div style="background-color: #f8f9ff; border: 1px solid #e0e0f0; border-radius: 6px; padding: 20px; margin: 25px 0;">
                <p style="color: #333; font-size: 14px; margin: 0 0 8px 0; font-weight: bold;">Vos identifiants de connexion :</p>
                <p style="color: #555; font-size: 14px; margin: 4px 0;">
                  <span style="color: #888; display: inline-block; width: 90px;">Login :</span>
                  <strong>${username}</strong>
                </p>
                <p style="color: #555; font-size: 14px; margin: 4px 0;">
                  <span style="color: #888; display: inline-block; width: 90px;">Email :</span>
                  <strong>${email}</strong>
                </p>
              </div>
              <p style="color: #555555; font-size: 15px; line-height: 1.6;">
                Cliquez sur le bouton ci-dessous pour définir votre mot de passe et accéder à votre compte.
              </p>
              <div style="text-align: center; margin: 35px 0;">
                <a href="${setupUrl}"
                   style="background-color: #6366f1; color: #ffffff; padding: 14px 32px;
                          text-decoration: none; border-radius: 6px; font-size: 16px;
                          font-weight: bold; display: inline-block;">
                  Configurer mon mot de passe
                </a>
              </div>
              <p style="color: #888888; font-size: 13px; line-height: 1.6;">
                Ce lien expire dans <strong>48 heures</strong>.
                Si vous n'avez pas demandé la création de ce compte, ignorez cet e-mail.
              </p>
              <hr style="border: none; border-top: 1px solid #eeeeee; margin: 25px 0;">
              <p style="color: #aaaaaa; font-size: 12px;">
                Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br>
                <a href="${setupUrl}" style="color: #6366f1; word-break: break-all;">${setupUrl}</a>
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `Bonjour ${username},\n\nUn compte a été créé pour vous.\nLogin : ${username}\nEmail : ${email}\n\nConfigurez votre mot de passe en visitant ce lien (valable 48h) :\n${setupUrl}\n\nSi vous n'avez pas demandé ce compte, ignorez cet e-mail.`
    });
    console.log('[Email] Password setup email sent to:', email);
    return true;
  } catch (error) {
    console.error('[Email] Failed to send password setup email:', error);
    return false;
  }
}

export async function sendWelcomeEmailWithPassword(
  email: string,
  username: string,
  password: string,
  shopName?: string
): Promise<boolean> {
  if (!transporter) {
    console.log('[Email] No email transport configured. Welcome email (dev mode) for:', username);
    return false;
  }

  const loginUrl = APP_URL;

  try {
    await transporter.sendMail({
      to: email,
      from: `"Trade-In Platform" <${FROM_EMAIL}>`,
      subject: `Votre compte a été créé - ${shopName || 'Trade-In Platform'}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 20px;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <div style="background-color: #1a1a2e; padding: 30px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 24px;">Bienvenue sur la plateforme</h1>
              ${shopName ? `<p style="color: #a0a0c0; margin: 10px 0 0 0;">${shopName}</p>` : ''}
            </div>
            <div style="padding: 40px 30px;">
              <p style="color: #333333; font-size: 16px; line-height: 1.6;">
                Bonjour <strong>${username}</strong>,
              </p>
              <p style="color: #555555; font-size: 15px; line-height: 1.6;">
                Un compte a été créé pour vous sur la plateforme de reprise d'appareils.
                Voici vos identifiants de connexion :
              </p>
              <div style="background-color: #f8f9ff; border: 1px solid #e0e0f0; border-radius: 6px; padding: 24px; margin: 25px 0;">
                <p style="color: #333; font-size: 15px; margin: 0 0 12px 0; font-weight: bold;">Vos identifiants :</p>
                <p style="color: #555; font-size: 15px; margin: 8px 0;">
                  <span style="color: #888; display: inline-block; width: 110px;">Login :</span>
                  <strong style="color: #1a1a2e;">${username}</strong>
                </p>
                <p style="color: #555; font-size: 15px; margin: 8px 0;">
                  <span style="color: #888; display: inline-block; width: 110px;">Email :</span>
                  <strong style="color: #1a1a2e;">${email}</strong>
                </p>
                <p style="color: #555; font-size: 15px; margin: 8px 0;">
                  <span style="color: #888; display: inline-block; width: 110px;">Mot de passe :</span>
                  <strong style="color: #6366f1; font-family: monospace; font-size: 16px;">${password}</strong>
                </p>
              </div>
              <p style="color: #e55; font-size: 13px; line-height: 1.6; background: #fff5f5; border: 1px solid #fdd; border-radius: 4px; padding: 10px 14px;">
                🔒 Pour votre sécurité, nous vous recommandons de changer votre mot de passe après votre première connexion.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${loginUrl}"
                   style="background-color: #6366f1; color: #ffffff; padding: 14px 32px;
                          text-decoration: none; border-radius: 6px; font-size: 16px;
                          font-weight: bold; display: inline-block;">
                  Accéder à la plateforme
                </a>
              </div>
              <hr style="border: none; border-top: 1px solid #eeeeee; margin: 25px 0;">
              <p style="color: #aaaaaa; font-size: 12px;">
                Lien de connexion : <a href="${loginUrl}" style="color: #6366f1;">${loginUrl}</a>
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `Bonjour ${username},\n\nUn compte a été créé pour vous.\n\nVos identifiants :\nLogin : ${username}\nEmail : ${email}\nMot de passe : ${password}\n\nConnectez-vous sur : ${loginUrl}\n\nNous vous recommandons de changer votre mot de passe après votre première connexion.`
    });
    console.log('[Email] Welcome email with credentials sent to:', email);
    return true;
  } catch (error) {
    console.error('[Email] Failed to send welcome email:', error);
    return false;
  }
}

export async function sendPasswordResetEmail(
  email: string,
  username: string,
  token: string
): Promise<boolean> {
  const resetUrl = `${APP_URL}/setup-password?token=${token}&mode=reset`;

  if (!transporter) {
    console.log('[Email] No email transport configured. Password reset URL (dev mode):', resetUrl);
    return false;
  }

  try {
    await transporter.sendMail({
      to: email,
      from: `"Trade-In Platform" <${FROM_EMAIL}>`,
      subject: `Réinitialisation de votre mot de passe`,
      html: `
        <!DOCTYPE html>
        <html>
        <body style="font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 20px;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; padding: 40px 30px;">
            <h2 style="color: #1a1a2e;">Réinitialisation du mot de passe</h2>
            <p>Bonjour <strong>${username}</strong>,</p>
            <p>Vous avez demandé la réinitialisation de votre mot de passe. Cliquez sur le lien ci-dessous (valable 1 heure) :</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}" style="background-color: #6366f1; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                Réinitialiser mon mot de passe
              </a>
            </div>
            <p style="color: #888; font-size: 13px;">Si vous n'avez pas demandé cette réinitialisation, ignorez cet e-mail.</p>
          </div>
        </body>
        </html>
      `,
      text: `Bonjour ${username},\n\nRéinitialisez votre mot de passe :\n${resetUrl}\n\nCe lien expire dans 1 heure.`
    });
    return true;
  } catch (error) {
    console.error('[Email] Failed to send password reset email:', error);
    return false;
  }
}
