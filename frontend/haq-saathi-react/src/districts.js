// Uttar Pradesh district profiles: https://www.nri.up.gov.in/en/page/district-profiles
export const districts = `Agra|आगरा
Aligarh|अलीगढ़
Ambedkar Nagar|अम्बेडकर नगर
Amethi|अमेठी
Amroha|अमरोहा
Auraiya|औरैया
Ayodhya|अयोध्या
Azamgarh|आज़मगढ़
Baghpat|बागपत
Bahraich|बहराइच
Ballia|बलिया
Balrampur|बलरामपुर
Banda|बाँदा
Barabanki|बाराबंकी
Bareilly|बरेली
Basti|बस्ती
Bhadohi|भदोही
Bijnor|बिजनौर
Budaun|बदायूँ
Bulandshahr|बुलंदशहर
Chandauli|चंदौली
Chitrakoot|चित्रकूट
Deoria|देवरिया
Etah|एटा
Etawah|इटावा
Farrukhabad|फ़र्रुख़ाबाद
Fatehpur|फ़तेहपुर
Firozabad|फ़िरोज़ाबाद
Gautam Buddha Nagar|गौतम बुद्ध नगर
Ghaziabad|गाज़ियाबाद
Ghazipur|गाज़ीपुर
Gonda|गोंडा
Gorakhpur|गोरखपुर
Hamirpur|हमीरपुर
Hapur|हापुड़
Hardoi|हरदोई
Hathras|हाथरस
Jalaun|जालौन
Jaunpur|जौनपुर
Jhansi|झाँसी
Kannauj|कन्नौज
Kanpur Dehat|कानपुर देहात
Kanpur Nagar|कानपुर नगर
Kasganj|कासगंज
Kaushambi|कौशाम्बी
Kushinagar|कुशीनगर
Lakhimpur Kheri|लखीमपुर खीरी
Lalitpur|ललितपुर
Lucknow|लखनऊ
Maharajganj|महराजगंज
Mahoba|महोबा
Mainpuri|मैनपुरी
Mathura|मथुरा
Mau|मऊ
Meerut|मेरठ
Mirzapur|मिर्ज़ापुर
Moradabad|मुरादाबाद
Muzaffarnagar|मुज़फ़्फ़रनगर
Pilibhit|पीलीभीत
Pratapgarh|प्रतापगढ़
Prayagraj|प्रयागराज
Rae Bareli|रायबरेली
Rampur|रामपुर
Saharanpur|सहारनपुर
Sambhal|सम्भल
Sant Kabir Nagar|संत कबीर नगर
Shahjahanpur|शाहजहाँपुर
Shamli|शामली
Shravasti|श्रावस्ती
Siddharth Nagar|सिद्धार्थनगर
Sitapur|सीतापुर
Sonbhadra|सोनभद्र
Sultanpur|सुल्तानपुर
Unnao|उन्नाव
Varanasi|वाराणसी`.split('\n').map(line => { const [en, hi] = line.split('|'); return { en, hi } })
