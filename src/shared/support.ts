/**
 * Notices words that may mean someone is thinking of harming themselves, so the app can quietly offer support before
 * or after they post. It runs on the person's own device; a match is never sent, stored, counted or shown to anyone.
 * It never blocks a post and it is not a diagnosis. The wording and the helplines must be approved by a person.
 */
const EN = ['kill myself', 'killing myself', 'end my life', 'ending my life', 'take my own life', 'want to die', 'wanna die', 'suicide', 'suicidal', 'hurt myself', 'hurting myself', 'harm myself', 'self harm', 'cut myself', 'cutting myself', 'no reason to live', 'better off dead', 'dont want to live', 'do not want to live', 'dont want to be alive'];
const HI = ['आत्महत्या', 'खुदकुशी', 'ख़ुदकुशी', 'मरना चाहता', 'मरना चाहती', 'जीना नहीं चाहता', 'जीना नहीं चाहती', 'अपनी जान ले', 'खुद को नुकसान', 'ख़ुद को नुकसान'];
const HINGLISH = ['marna chahta', 'marna chahti', 'jeena nahi chahta', 'jeena nahi chahti', 'khudkushi', 'aatmahatya', 'atmahatya', 'apni jaan le'];

export function mayNeedSupport(text: string): boolean {
  const t = ` ${text.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;
  return EN.some((p) => t.includes(` ${p} `)) || HINGLISH.some((p) => t.includes(` ${p}`)) || HI.some((p) => t.includes(p));
}
