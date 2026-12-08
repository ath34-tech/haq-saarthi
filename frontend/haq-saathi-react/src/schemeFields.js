// ---------------------------------------------------------------------------
// Single source of truth for the 17 standard UPBOCW schemes lives in the
// backend now (backend/data/schemes.json, via POST /match). This file only
// (a) asks the EXTRA questions the backend's rules engine needs beyond what
// onboarding already collected (age/days/card), and (b) converts the answers
// into the flat profile shape backend/app/models.py's WorkerProfile expects.
// See llm-communication/decision-log.md D-011/D-012 for why the two engines
// (Codex's old eligibility.js vs Claude's backend) were merged into this one.
// ---------------------------------------------------------------------------

import { atalQuestions } from './eligibility.js'

const extraCriteriaQuestions = [
  { id: 'membership_years', text: 'आप लगातार कितने साल से श्रमिक कल्याण बोर्ड के सदस्य हैं?', number: true },
  { id: 'has_own_land', text: 'क्या आपकी अपनी ज़मीन है?' },
  { id: 'has_pucca_house', text: 'क्या आपका पक्का मकान पहले से बना हुआ है?' },
  { id: 'has_bpl_card', text: 'क्या आपके पास BPL (गरीबी रेखा से नीचे) कार्ड है?' },
  { id: 'has_disability', text: 'क्या आपको या परिवार में किसी को दिव्यांगता है?' },
  { id: 'disability_percentage', text: 'दिव्यांगता कितने प्रतिशत है?', number: true, when: p => p.has_disability === 'yes' },
  { id: 'is_ex_serviceman', text: 'क्या आप भूतपूर्व सैनिक (पूर्व सेना में) रह चुके हैं?' },
  { id: 'has_newborn', text: 'क्या परिवार में हाल ही में बच्चे का जन्म हुआ है, या कोई बच्चा 2 साल से छोटा है?' },
  { id: 'children_count', text: 'आपके कुल कितने बच्चे हैं?', number: true },
  { id: 'studying', text: 'क्या आपका कोई बच्चा अभी स्कूल या कॉलेज में पढ़ रहा है?' },
  { id: 'currentLevel', text: 'बच्चा अभी किस कक्षा या कोर्स में पढ़ता है?', when: p => p.studying === 'yes', options: [['primary', 'कक्षा 1 से 5'], ['middle', 'कक्षा 6 से 8'], ['secondary', 'कक्षा 9 से 12'], ['iti', 'आईटीआई / डिप्लोमा'], ['higher', 'कॉलेज / यूनिवर्सिटी'], ['other', 'अन्य']] },
  { id: 'child_merit_percentage', text: 'पिछली परीक्षा में बच्चे के कितने प्रतिशत अंक आए?', number: true, when: p => p.currentLevel === 'iti' },
  { id: 'child_age', text: 'पढ़ने वाले बच्चे की उम्र क्या है?', number: true, when: p => p.currentLevel === 'higher' },
  { id: 'has_daughter_marriage', text: 'क्या आपकी बेटी की शादी के लिए सहायता चाहिए?' },
  { id: 'daughter_age_at_marriage', text: 'शादी के समय बेटी की उम्र क्या थी या होगी?', number: true, when: p => p.has_daughter_marriage === 'yes' },
]

// Atal Awasiya Vidyalaya admission questions are a separate special case
// (see eligibility.js) but answered in the same wizard flow for one smooth
// worker experience, rather than a second disconnected form.
export const questions = [...extraCriteriaQuestions, ...atalQuestions]

function bool(value) {
  if (value === 'yes') return true
  if (value === 'no') return false
  return undefined
}

function num(value) {
  if (value === undefined || value === null || value === '' || value === 'unknown') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

/** Convert worker.profile (onboarding fields + wizard answers, all strings) into
 * the flat profile object backend's POST /match expects. */
export function buildBackendProfile(profile) {
  const level = profile.currentLevel
  return {
    age: num(profile.age),
    work_days_last_12_months: num(profile.days),
    upbocw_registered: profile.card === 'हाँ' ? true : profile.card === 'नहीं' ? false : undefined,
    membership_years: num(profile.membership_years),
    has_own_land: bool(profile.has_own_land),
    has_pucca_house: bool(profile.has_pucca_house),
    has_bpl_card: bool(profile.has_bpl_card),
    has_disability: bool(profile.has_disability),
    disability_percentage: num(profile.disability_percentage),
    is_ex_serviceman: bool(profile.is_ex_serviceman),
    has_newborn: bool(profile.has_newborn),
    children_count: num(profile.children_count),
    child_in_school_primary: level ? level === 'primary' : undefined,
    child_in_school_middle: level ? level === 'middle' : undefined,
    child_in_school_secondary: level ? level === 'secondary' : undefined,
    child_in_iti_diploma: level ? level === 'iti' : undefined,
    child_in_higher_education: level ? level === 'higher' : undefined,
    child_merit_percentage: num(profile.child_merit_percentage),
    child_age: num(profile.child_age),
    has_daughter_marriage: bool(profile.has_daughter_marriage),
    daughter_age_at_marriage: num(profile.daughter_age_at_marriage),
  }
}
