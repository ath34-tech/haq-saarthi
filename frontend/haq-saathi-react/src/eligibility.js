// ---------------------------------------------------------------------------
// This file used to hold a full local rules engine duplicating the backend's
// (schemes.json, 17 UPBOCW welfare schemes). That duplication is now removed —
// Schemes.jsx calls the real backend (POST /match) for all 17 standard
// schemes, same source Chat uses. See decision-log.md D-011/D-012.
//
// "Atal Awasiya Vidyalaya" admission is kept here as a deliberate exception:
// it is a SCHOOL ADMISSION scheme (district/date/notice-driven, not a flat
// welfare-criteria match), not one of the 17 UPBOCW benefit schemes, so it
// doesn't fit the generic rules engine. It stays its own special case.
// ---------------------------------------------------------------------------

const board = 'https://saharanpur.nic.in/labour-department/'
const atalNotice = 'https://lucknow.nic.in/document/notice-regarding-admission-in-atal-awasiya-vidyalaya/'

export const atalQuestions = [
  { id: 'school', text: 'क्या आप किसी बच्चे का अटल आवासीय विद्यालय में दाखिला चाहते हैं?' },
  { id: 'schoolClass', text: 'आप बच्चे का दाखिला किस कक्षा में चाहते हैं?', when: p => p.school === 'yes', options: [['6', 'कक्षा 6'], ['9', 'कक्षा 9'], ['other', 'कोई और कक्षा']] },
  { id: 'schoolCategory', text: 'अटल विद्यालय में किस श्रेणी से आवेदन करेंगे?', when: p => p.school === 'yes', options: [['worker', 'पंजीकृत निर्माण श्रमिक का बच्चा'], ['other', 'कोविड अनाथ / मुख्यमंत्री बाल सेवा योजना'], ['neither', 'इनमें से कोई नहीं']] },
  { id: 'schoolBirth', text: 'जिस बच्चे के लिए दाखिला चाहिए, उसकी जन्मतिथि क्या है?', date: true, when: p => p.school === 'yes' && ['6', '9'].includes(p.schoolClass) },
  { id: 'schoolSex', text: 'कक्षा 9 में जिस बच्चे का दाखिला चाहिए, वह लड़की है या लड़का?', when: p => p.school === 'yes' && p.schoolClass === '9', options: [['girl', 'लड़की'], ['boy', 'लड़का']] },
  { id: 'schoolYearsAtCutoff', text: '30 अक्टूबर 2026 तक क्या बोर्ड की सदस्यता के तीन साल पूरे थे?', when: p => p.school === 'yes' && p.schoolCategory === 'worker' },
  { id: 'schoolThirdChild', text: 'क्या परिवार के दो बच्चे श्रमिक श्रेणी से पहले ही दाखिला पा चुके हैं?', when: p => p.school === 'yes' && p.schoolCategory === 'worker' },
]

const rule = (id, test, pass, fail) => ({ id, test, pass, fail })
const yes = (id, pass, fail) => rule(id, p => p[id] === 'yes', pass, fail)
const districtGroup = ['Lucknow', 'Hardoi', 'Lakhimpur Kheri', 'Rae Bareli', 'Sitapur', 'Unnao']
const districtGroupHindi = ['लखनऊ', 'हरदोई', 'लखीमपुर खीरी', 'रायबरेली', 'सीतापुर', 'उन्नाव']
const schoolScope = p => districtGroup.includes(p.district) || districtGroupHindi.includes(p.district)

const schoolRules = [
  rule('schoolClass', p => ['6', '9'].includes(p.schoolClass), 'माँगी गई कक्षा इस नोटिस में है।', 'लखनऊ के इस नोटिस में केवल कक्षा 6 और 9 हैं।'),
  rule('schoolCategory', p => p.schoolCategory !== 'neither', 'बताई गई श्रेणी इस नोटिस में है।', 'बताई गई श्रेणी इस नोटिस में शामिल नहीं है।'),
  rule('schoolBirth', p => p.schoolClass === '6' ? p.schoolBirth >= '2015-05-01' && p.schoolBirth <= '2017-07-31' : p.schoolBirth >= '2012-05-01' && p.schoolBirth <= '2014-07-31', 'जन्मतिथि चुनी हुई कक्षा की सीमा में है।', 'जन्मतिथि चुनी हुई कक्षा की प्रकाशित सीमा से बाहर है।'),
  rule('schoolSex', p => p.schoolSex === 'girl', 'कक्षा 9 के लखनऊ नोटिस में लड़कियों की सीट है।', 'इस लखनऊ नोटिस में कक्षा 9 की सीटें लड़कियों के लिए हैं।'),
  rule('card', p => p.card === 'हाँ', 'बोर्ड का श्रमिक कार्ड बताया गया है।', 'उत्तर प्रदेश का श्रमिक कार्ड नहीं है।'),
  yes('schoolYearsAtCutoff', 'निर्धारित तारीख तक तीन साल पूरे बताए हैं।', '30 अक्टूबर 2026 तक बोर्ड की तीन साल की सदस्यता पूरी नहीं थी।'),
  rule('schoolThirdChild', p => p.schoolThirdChild === 'no', 'परिवार ने दो दाखिलों की सीमा पूरी नहीं की है।', 'परिवार के दो दाखिले पहले ही हो चुके हैं।'),
]

// Short ids used only by the atal card's own document list (no backend
// document-guides.json entry exists for a couple of these — pen/caste —
// so those two stay plain text instead of an expandable how-to guide).
export const atalDocuments = {
  birth: 'birth_certificate', childId: 'aadhaar', photo: 'photo', school: 'school_enrollment_certificate', card: 'labour_card',
}
export const atalDocumentLabels = {
  pen: 'बच्चे का स्कूल से जारी PEN', caste: 'लागू होने पर जाति प्रमाणपत्र', family: 'श्रेणी का प्रमाण, जैसे मृत्यु प्रमाणपत्र या बाल सेवा योजना की पात्रता',
}

function evaluate(rules, profile, questions) {
  const met = [], failed = [], missing = []
  for (const item of rules) {
    const value = profile[item.id]
    if (value == null || value === '' || value === 'unknown') {
      missing.push(questions.find(question => question.id === item.id)?.text ?? 'जानकारी पूरी करें।')
    } else if (item.test(profile)) met.push(item.pass)
    else failed.push(item.fail)
  }
  return { met, failed, missing, status: failed.length ? 'mismatch' : missing.length ? 'unknown' : 'match' }
}

export function atalResult(profile) {
  const scheme = { id: 'atal', name: 'अटल आवासीय विद्यालय', category: 'स्कूल प्रवेश (UPBOCW की 17 योजनाओं से अलग)', source: atalNotice, next: 'अपने मंडल का प्रवेश नोटिस पढ़ें और दाखिले का फॉर्म पिछले स्कूल से प्रमाणित कराएँ।' }
  const commonDocs = ['birth', 'childId', 'pen', 'photo', 'school', 'caste']
  const docs = profile.schoolCategory === 'worker' ? ['card', ...commonDocs] : profile.schoolCategory === 'other' ? ['family', ...commonDocs] : commonDocs
  if (profile.school === 'no' || !profile.school) return { ...scheme, docs, met: [], missing: [], failed: ['अभी आवासीय विद्यालय में दाखिले की जरूरत नहीं बताई।'], status: 'mismatch' }
  if (!schoolScope(profile)) return { ...scheme, docs, met: [], failed: [], missing: ['अपने मंडल का ताज़ा प्रवेश नोटिस देखें। नीचे दिया गया नोटिस लखनऊ मंडल का है।'], status: 'unknown' }
  const rules = schoolRules.filter(item => {
    if (item.id === 'schoolBirth') return ['6', '9'].includes(profile.schoolClass)
    if (item.id === 'schoolSex') return profile.schoolClass === '9'
    return ['schoolClass', 'schoolCategory'].includes(item.id) || profile.schoolCategory === 'worker'
  })
  const exam = { '6': 'कक्षा 6 — मानसिक योग्यता, अंकगणित और भाषा।', '9': 'कक्षा 9 — हिन्दी, अंग्रेज़ी, गणित और विज्ञान।' }[profile.schoolClass]
  return { ...scheme, docs, exam, ...evaluate(rules, profile, atalQuestions) }
}

export const boardLink = board
