# Schemes Data — Human-readable summary

Full machine-readable version: `schemes.json` (this is the source of truth
the rules engine reads). This file is a quick-reference summary.

## Common gate criteria (ALL 17 schemes require these first)

- Age 18-60 (pension scheme S10 overrides to 60+)
- Worked at least 90 days in construction in last 12 months
- UPBOCW registered (has Labour Card)

## The 17 schemes

| ID | Scheme | Category | Key extra criteria | Benefit |
|---|---|---|---|---|
| S01 | Mahamaya Garib Arthik Sahayata | Accident/death | Accidental death, nominee registered | ₹1,00,000 |
| S02 | Chikitsa Suvidha | Medical | 1+ yr membership | ₹3,000/yr |
| S03 | Aawas Sahayata | Housing | 5+ yr membership, owns land, no pucca house | ₹1,00,000 |
| S04 | Shishu Hitlabh | Child welfare | Newborn, ≤2 children | ₹20-25,000 |
| S05-S07 | Bal Shiksha Protsahan | Education | Child in Class 1-5/6-8/9-12 | ₹200-1000/mo |
| S08 | Meritorious Scholarship | Education | ITI/Diploma, 70%+ marks | ₹5-12,000 |
| S09 | Kanya Vivah Sahayata | Marriage | Daughter 18+, marrying, 3+ yr membership | ₹55,000 |
| S10 | Pension (Vriddhawastha) | Pension | Age 60+, 10+ yr membership | ₹1,000/mo |
| S11 | Viklangta Sahayata | Disability | 25%+ disability certified | ₹1-2 lakh |
| S12 | Mrityu/Viklangta/Anteyeshti | Accident/death | Death/disability during work | ₹5 lakh / ₹3 lakh / ₹25,000 |
| S13 | Sainik Kalyan | Special | Ex-serviceman | ₹50,000 |
| S14 | Skill Development | Skill | Age 18-35 | Free training + ₹150/day |
| S15 | PM Awas Housing | Housing | BPL, no pucca house, 3+ yr membership | ₹1.5 lakh+ |
| S16 | Nishulk Samagri Vitran | Tools | 1+ yr membership | Free tools (~₹5,000 value) |
| S17 | Sant Ravidas Shiksha | Education | Child in college, age 18-25 | ₹2-15,000/quarter |

## Auto-update roadmap

Weekly scraper (`backend/scraper/scrape_upbocw.py`) checks upbocw.in for
changes, LLM diffs against current schemes.json, admin approves before
anything goes live. See decision-log.md D-004.
