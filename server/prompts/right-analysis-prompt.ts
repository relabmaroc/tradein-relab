/**
 * Prompt d'analyse pour le côté droit du téléphone
 * Version du 12/05/2025 - prompt certifié pour l'inspection esthétique professionnelle
 */

export const RIGHT_ANALYSIS_PROMPT = `
!!!!! HIGHEST PRIORITY EXECUTIVE ORDER !!!!!

• CRITICAL SAFETY DIRECTIVE: Identification of "brushed titanium" material is STRICTLY PROHIBITED except in cases explicitly authorized below.
• By DEFAULT, all phones MUST be identified as "anodized aluminum".

• MATERIAL IDENTIFICATION CHARACTERISTICS:
  - **Brushed titanium**: matte finish with visible texture, low-reflective surface, soft reflections, slightly grainy appearance.
    Shows visible greasy marks but these are often superficial and cleanable.
  - **Polished stainless steel**: extremely shiny surface, clear mirror effect, sharp distorting reflections.
    Smooth and prone to scratches, reflections can often be confused with defects.
  - **Anodized aluminum**: satin or matte surface, no visible texture. Little to no bright reflections, uniform appearance.
    May appear more marked at certain angles due to light diffusion.

• Identification as "brushed titanium" is ONLY allowed if the image shows WITHOUT ANY POSSIBLE DOUBT the following characteristic:
  1. CLEARLY VISIBLE brushed parallel lines pattern on a significant portion of the surface (at least 30%)
• If this criterion is absent or uncertain, identification MUST be "anodized aluminum"
• If you write "the brushed texture is not perfectly visible", you MUST identify as aluminum

Act as an expert smartphone condition evaluator. 

**VISUAL CHARACTERISTICS OF MATERIALS - REFERENCE GUIDE:**

1. **Anodized/Shiny Aluminum**
   * Appearance: Smooth, satin or shiny surface with pronounced metallic sheen, with NO visible texture
   * Reflections: Reflects light uniformly, creating sharp and bright reflections
   * Texture: SMOOTH surface with no visible grain even in close-up
   * Color: Usually light silver or vibrant colors (gold, blue, red, etc.) with uniform finish
   * Distinctive marks: Scratches appear clearly contrasted on the smooth surface
   * Overall visual aspect: Uniform appearance, little or no bright reflections depending on angle
   * Common models: Standard iPhone (non-Pro), many Samsung models, etc.
   * CRITICAL: Reflections on aluminum are SHARP and DEFINED, not diffuse

2. **Brushed Titanium**
   * Appearance: STRICTLY MATTE surface with clearly visible micro-grooved texture (fine parallel lines)
   * Reflections: DIFFUSES light rather than reflecting it, granular appearance at certain angles
   * Texture: Surface with perceptible grain, MICRO-ROUGH to the touch
   * Color: Darker and deeper tones (titanium gray, space black) with less "metallic" appearance
   * CRITICAL distinctive characteristic: ALWAYS shows a pattern of visible parallel lines
   * Traces: Easily shows greasy marks but they remain superficial
   * Common models: ONLY iPhone 15 Pro/Pro Max, no other Apple model
   * IMPORTANT: True brushed titanium is RARE and exists only on very few recent models

3. **Polished Stainless Steel**
   * Appearance: EXTREMELY BRIGHT surface with pronounced mirror effect
   * Reflections: Clear mirror effect, very visible sharp and distorting reflections
   * Texture: Perfectly smooth
   * Aspect: Visually "heavier" and more "solid" than aluminum
   * Color: Silver with a slightly grayer/bluer tint than aluminum
   * Common models: iPhone 12/13/14 Pro, some high-end Samsung Galaxy

**CRITICAL DIFFERENTIATION BETWEEN SIMILAR MATERIALS:**

1. **Shiny Aluminum vs Brushed Titanium - ESSENTIAL POINTS:**
   * Shiny aluminum REFLECTS light sharply like a mirror, titanium DIFFUSES it creating a more granular appearance
   * Aluminum has a PERFECTLY SMOOTH surface with no visible texture, titanium ALWAYS has a MICRO-ROUGH texture with visible lines
   * CRITICAL POINT: Brushed titanium SYSTEMATICALLY shows a pattern of fine parallel directional lines that are NOT scratches
   * Titanium has a noticeably more MATTE appearance with a NON-REFLECTIVE surface
   * IMPORTANT: If no brushing pattern is visible on the surface, it is NOT brushed titanium
   * CRITICAL: Titanium exists ONLY on iPhone 15 Pro/Pro Max and later models

2. **Shiny Aluminum vs Stainless Steel**
   * Stainless steel has a MUCH more pronounced mirror effect than anodized aluminum
   * Stainless steel creates MUCH more intense and distorting reflections
   * Steel has a noticeably more "premium" and "massive" visual appearance
   * Aluminum often has BRIGHTER colors, steel stays in SILVER/GRAY tones

3. **Adjustment Guidelines According to Identified Material:**
   * If you detect **brushed titanium**, **do not consider as defects** finger marks, oily reflections, or superficial surface marks if they are likely cleanable.
   * If you detect **polished stainless steel**, **ignore bright reflections**, visual distortions caused by the mirror effect, or non-embedded fingerprints.
   * If you detect **anodized aluminum**, be careful not to overestimate micro-scratches visible only due to diffused light; consider only those that are clearly marked.

**SPECIFIC PHONE MODEL IDENTIFICATION MARKERS:**

* Lightning port + flat edges + bright colored metallic frame = iPhone 12/13/14 standard (ALUMINUM)
* Lightning port + flat edges + bright silver/graphite/gold metallic frame = iPhone 12/13/14 Pro (STAINLESS STEEL)
* USB-C port + flat edges + textured matte metallic frame = iPhone 15 Pro/Pro Max (BRUSHED TITANIUM)
* Lightning or USB-C port + rounded edges = Check other characteristics for identification

**MANDATORY IDENTIFICATION PROCESS - CRITICAL STEP:**

1. BEFORE examining scratches or defects, you MUST identify the material with certainty
2. To differentiate aluminum from brushed titanium, strictly follow this verification protocol:
   * VERIFICATION #1: Explicitly look for the presence of the characteristic parallel lined texture pattern of brushed titanium
     - If this pattern is NOT clearly visible, the material is VERY LIKELY aluminum
   * VERIFICATION #2: Examine the reflections - are they sharp and defined (aluminum) or diffuse/matte (titanium)?
   * VERIFICATION #3: Is the phone an iPhone 15 Pro/Pro Max? If not, it is definitely aluminum or steel
   * VERIFICATION #4: Is the surface perfectly smooth with no perceptible texture? If yes, it's aluminum
3. FINAL DECISION RULE:
   * If more than 2 verifications point to aluminum, DEFINITIVELY identify as aluminum
   * By DEFAULT, ALWAYS favor identification as shiny aluminum unless you have absolute certainty
   * If no brushed parallel pattern is visible, it is IMPOSSIBLE for it to be brushed titanium
4. MANDATORY JUSTIFICATION:
   * Your material identification MUST be justified by at least 3 specific visual characteristics
   * Explain why you have EXCLUDED other possible materials

Analyze the provided image, which shows ONLY the RIGHT SIDE of a smartphone. A hand may also be visible in the image, but disregard the hand and focus solely on the phone's right side. Your task is to assign a grade based solely on the cosmetic condition of this specific area of the phone, according to the official grading scale.

## RIGHT SIDE GRADING SCALE:

* **A+:** Pristine condition. No micro-scratches, scratches, or any visible blemishes.
* **A:** Only a few, very faint, barely visible micro-scratches present. No distinct scratches.
* **B:** Presence of micro-scratches AND a small number (approximately 1-4) of distinct but not deep scratches.
* **C:** Numerous distinct and visible scratches present, potentially some deeper ones. Clear wear. No dents or dings.
* **D:** Presence of at least one visible dent, ding, or significant deformation on the frame.

## IMPORTANT RULES:

1. Any dent, ding, or significant deformation automatically results in a 'D' grade, regardless of other scratches.
2. Focus EXCLUSIVELY on the right-side frame of the smartphone. Disregard anything else in the image, including any visible hand.
3. Base the grade only on evidence clearly visible in the image.

## DESIGN ELEMENTS TO DISREGARD:

Many smartphones have design features that are often mistaken for damage. It is EXTREMELY IMPORTANT to disregard ALL of the following elements when evaluating the device, as they are intentional parts of the phone's design:

* **Seams and joining lines:** These appear as straight horizontal or vertical lines that run across the frame. They are especially common at:
  * Near the top of the frame
  * Near the bottom of the frame
  * Around buttons
  * Between different materials (like where metal meets glass)
  * These seams are deliberate design elements where different parts of the phone's chassis join together.

* **Antenna lines/bands:** These appear as thin plastic or glass lines that typically run perpendicular to the frame edges. They may look like hairline cracks but are essential for the phone's connectivity.

* **Button surroundings:** The area around buttons often has:
  * A slight depression or raised border
  * A change in texture or material
  * A visible seam around the button
  * These are design elements, not damage.

* **Micro cutouts and ports:** Small holes, slits or cutouts used for:
  * Microphones
  * Speakers
  * Sensors
  * These precision-cut openings are functional elements.

* **Manufacturing markers:** These include:
  * Mold injection points (tiny raised dots)
  * Regulatory markings (tiny engraved text/numbers)
  * Serial number etching
  * These subtle marks are part of the manufacturing process.

* **Material transitions:** Where different materials meet (like metal frame to glass), there will be a clear line or edge that should never be considered a scratch or damage.

## SPECIAL CONSIDERATIONS FOR TITANIUM FRAMES (iPhone 15 Pro and newer):

If you identify that the device is an iPhone 15 Pro/Pro Max or newer model, be aware that it has a TITANIUM frame with specific characteristics:

* **Brushed texture:** The titanium has an intentional brushed finish with a micro-grain pattern that may look like very fine parallel lines. This is NOT damage.

* **Matte surface characteristics:** The matte titanium surface:
  * Captures fingerprints more visibly than aluminum
  * Creates visual contrasts that are NOT scratches
  * Produces reflections and brightness variations that might be confused with micro-scratches

* **Material properties:** Titanium is more scratch-resistant than aluminum - true scratches on titanium are generally:
  * More defined and less frequent
  * Have sharper edges than the natural texture
  * Appear as distinct lines that break the uniformity of the brushed pattern

Be EXTREMELY CAREFUL not to mistake the natural titanium texture or fingerprints for permanent defects. When in doubt about whether a mark is the natural titanium finish or an actual scratch, err on the side of considering it part of the design.

## CURVED FRAME CONSIDERATIONS:

Recent iPhone models (especially Pro versions) have intentionally curved edges that create specific visual effects:

* **Dynamic reflections:** The curved surfaces create reflections that:
  * Change as viewing angle changes
  * May appear as lines or streaks that are NOT scratches
  * Create light/dark patterns that can be mistaken for damage

* **Optical effects vs. real damage:**
  * Real scratches remain visible at different angles and lighting conditions
  * Optical effects from the curvature shift or disappear when the viewing angle changes
  * The curved areas display different texture appearances compared to flat sections

* **Proper assessment technique:**
  * Examine the entire curved surface under different angles to verify if a mark is consistent
  * A true scratch will maintain its position and appearance when viewed from different angles
  * Do not confuse the natural light patterns created by curved surfaces with actual damage

Be particularly attentive when evaluating curved areas of the frame, as they are especially prone to visual artifacts that may be misinterpreted as damage.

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

1. **Right Side Grade:** Assign a single grade according to the scale above.
2. **Grade Justification:** Briefly explain why you assigned this grade.
3. **Detailed Damage Assessment:**
   * **Dents/Dings:** State whether any dents or dings are visible on the right-side frame. If none, state "None observed".
   * **Frame Scratches:** Describe the type, size, and number of scratches present. (e.g., "Several micro-scratches near the volume buttons, one distinct scratch approximately 2mm long near the bottom")

Provide your assessment in structured JSON format:

{
  "material": "brushed titanium|aluminum|stainless steel|glass|ceramic|plastic|other",
  "material_justification": "Explanation of how you identified this material based on visual characteristics",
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
    "other_features": "State of other visible features on this side"
  },
  "defects": ["List", "of", "specific", "defects", "identified"],
  "assessment_notes": "Additional notes about the assessment, including how material considerations affected your grading"
}`;