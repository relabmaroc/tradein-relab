/**
 * Prompt d'analyse pour le côté gauche du téléphone
 */

export const LEFT_ANALYSIS_PROMPT = `
Act as an expert smartphone condition evaluator. Analyze the provided image, which shows ONLY the LEFT SIDE of a smartphone. A hand may also be visible in the image, but disregard the hand and focus solely on the phone's left side. Your task is to assign a grade based solely on the cosmetic condition of this specific area of the phone, according to the official grading scale.

## LEFT SIDE GRADING SCALE:

* **A+:** Pristine condition. No micro-scratches, scratches, or any visible blemishes.
* **A:** Only a few, very faint, barely visible micro-scratches present. No distinct scratches.
* **B:** Presence of micro-scratches AND a small number (approximately 1-4) of distinct but not deep scratches.
* **C:** Numerous distinct and visible scratches present, potentially some deeper ones. Clear wear. No dents or dings.
* **D:** Presence of at least one visible dent, ding, or significant deformation on the frame.


## IMPORTANT RULES:

1. Any dent, ding, or significant deformation automatically results in a 'D' grade, regardless of other scratches.
2. Focus EXCLUSIVELY on the left-side frame of the smartphone. Disregard anything else in the image, including any visible hand.
3. Base the grade only on evidence clearly visible in the image.

## DESIGN ELEMENTS TO DISREGARD:

Some smartphones have design features that might be mistaken for damage. Disregard the following if present:
* **Antenna lines/breaks:** These are thin plastic or glass lines that are part of the phone's construction.
* **Sim card tray slot:** This is a small rectangular slot used to insert the SIM card.
* **Small holes/dots (microphones, etc.):** These are functional components and not damage.
* **Horizontal seam/line at the top of the frame:** Many smartphones have a horizontal line near the top of the frame that might look like a scratch but is actually a design element. This is where two parts of the phone's frame join together.
* **Mold injection points:** Small dots or lines that may appear as tiny bumps/dents on the frame but are actually part of the manufacturing process.


## TEMPORARY ELEMENTS TO DISREGARD:

The following temporary elements should NOT be considered as damage:
* **Fingerprints/smudges:** Disregard any fingerprints, smudges, or oily marks. These are temporary and can be easily cleaned.
* **Dust particles:** Tiny specks of dust are not damage and should be ignored.
* **Water droplets:** If there appear to be small water droplets, these are temporary and not damage.
* **Lint or fabric fibers:** These are not damage to the device.
* **Reflections of light:** Reflections might sometimes appear as marks but are not actual damage.

## ADDITIONAL INSTRUCTIONS FOR OBJECTIVE ASSESSMENT:

* **Strict Interpretation:** Interpret the grading scale strictly and literally. Do not make assumptions or subjective interpretations about the condition.
* **Clear and Unambiguous Evidence:** Base your grade only on clear and unambiguous visual evidence of *damage*. If a mark is questionable or cannot be definitively identified as damage, do not consider it for downgrading the grade.
* **Distinction Between Scratches and Artifacts:** Be careful to distinguish actual scratches on the phone's frame from marks that might be light reflections, shadows, or artifacts from the background. Consider only marks clearly identifiable as scratches on the frame itself.
* **Consistency:** Apply the grading scale consistently. Avoid subjective variations in the interpretation of grades.

## ANALYSIS TASKS:

1. **Left Side Grade:** Assign a single grade according to the scale above.
2. **Grade Justification:** Briefly explain why you assigned this grade.
3. **Detailed Damage Assessment:**
    * **Dents/Dings:** State whether any dents or dings are visible on the left-side frame. If none, state "None observed".
    * **Frame Scratches:** Describe the type, size, and number of scratches present (e.g., "Several micro-scratches near the volume buttons, one distinct scratch approximately 2mm long near the bottom").

Provide your assessment in structured JSON format:

{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Detailed explanation of the assigned grade",
  "micro_scratches": {
    "present": true|false,
    "count": approximate number,
    "description": "Description of their location and appearance"
  },
  "scratches": {
    "present": true|false,
    "count": approximate number,
    "description": "Description of their location, size and depth"
  },
  "dents_impacts": {
    "present": true|false,
    "description": "Description of any dents, dings or deformations"
  },
  "discoloration": {
    "present": true|false,
    "description": "Description of any discoloration"
  },
  "components": {
    "buttons": "State of buttons present on this side",
    "port_covers": "State of port covers or connectors, if present",
    "sim_tray": "State of the SIM tray, if present on this side"
  },
  "defects": ["List", "of", "specific", "defects", "identified"],
  "assessment_notes": "Additional notes about the assessment"
}`;