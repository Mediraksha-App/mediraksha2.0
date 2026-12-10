// HealthHub additional articles (original MediRaksha wording).
//
// Method: each article was written ONLY from the content of the cited pages (NHS and MedlinePlus,
// read when this file was written). Nothing was added from memory. Where the sources were silent
// on a heading, the heading is omitted rather than filled in. No doses are given anywhere.
// Sources are linked, never copied (licence_status = 'link_only').
//
// - Items marked "NHS only" or "MedlinePlus only" in the research notes are kept only when they are
//   plain facts; UK-specific services (NHS 111, UK vaccine schedules) are described generally.
// - Emergency wording says "your local emergency number (112 in India)" because the sources quote
//   UK and US numbers.
// - Section format: paragraphs separated by a blank line; lines starting with "- " are bullets.

const NHS = 'NHS (UK National Health Service)';
const MLP = 'MedlinePlus (U.S. National Library of Medicine)';
const L = (...items) => items.map((i) => `- ${i}`).join('\n');
const EMERGENCY = 'your local emergency number (112 in India)';

export const MORE_CONDITIONS = [
  {
    name: 'Stroke', slug: 'stroke', category: 'neurological', featured: true,
    aliases: ['mini-stroke', 'TIA', 'transient ischaemic attack'],
    short: 'A medical emergency in which blood flow to part of the brain is blocked or a blood vessel in the brain bursts.',
    sections: {
      overview: 'A stroke happens when blood flow to part of the brain stops. Brain cells begin to die within minutes, which can cause lasting brain damage, long-term disability or death. It affects speech and movement, can take a long time to recover from, and needs urgent hospital care.\n\nA transient ischaemic attack (TIA, or mini-stroke) is a short blockage of the blood supply to the brain. The damage is not permanent, but a TIA greatly raises the chance of a full stroke and should be treated as urgent.',
      symptoms: L(
        'Sudden weakness or drooping of the face, often on one side, or trouble smiling',
        'Sudden weakness or numbness in an arm, or being unable to hold both arms up',
        'Slurred or strange speech, confusion, or trouble understanding speech',
        'Sudden trouble seeing in one or both eyes',
        'Sudden trouble walking, dizziness, loss of balance or coordination',
        'Sudden severe headache with no known cause',
        'Other possible signs include memory loss, difficulty finding words, nausea or vomiting'
      ) + '\n\nSymptoms can pass after a short time. Medical help is still needed straight away.',
      causes: 'Most strokes are caused by a blood clot blocking a blood vessel in the brain (ischaemic stroke); about 8 in 10 strokes are of this type. The other type, haemorrhagic stroke, happens when a blood vessel in the brain bursts and bleeds.',
      risk_factors: L(
        'High blood pressure, the main risk factor',
        'Diabetes and heart disease, including an irregular heartbeat called atrial fibrillation',
        'High cholesterol and obesity',
        'Smoking, heavy alcohol use and illegal drug use',
        'An unhealthy diet and too little physical activity',
        'A previous stroke or TIA, or a family history of stroke',
        'Older age; the NHS also lists South Asian or Black background, sickle cell disease and migraine among the conditions linked with higher risk'
      ),
      types: L(
        'Ischaemic stroke: a clot blocks a blood vessel in the brain',
        'Haemorrhagic stroke: a blood vessel in the brain bursts',
        'TIA: a temporary blockage that does not cause lasting damage but is a warning sign'
      ),
      diagnosis: 'Doctors check symptoms and medical history, carry out a physical examination and test alertness, balance, coordination and strength. Brain scans (CT or MRI) show the type of stroke. Heart tests such as an ECG or echocardiogram, blood tests and ultrasound scans may also be used.',
      treatment: 'Treatment depends on the type of stroke and must start quickly.\n\n' + L(
        'For a clot: a medicine that dissolves the clot (it only works if given within a few hours of the first symptoms), or a procedure to remove the clot; antiplatelet or blood-thinning medicines may be used',
        'For bleeding: controlling the bleeding and treating its cause, which may include blood pressure medicines or surgery',
        'Longer term: medicines to lower blood pressure and cholesterol and to prevent clots',
        'Rehabilitation: physiotherapy, speech and swallowing therapy, vision and thinking exercises, and help with bladder and bowel problems'
      ),
      complications: 'A stroke can cause lasting brain damage, long-term disability or death. Recovery can take days or weeks, and for many people months or years, and may involve changes at home or at work. Effects can include weakness or numbness, problems with speech, swallowing, vision or memory, tiredness, and low mood or anxiety. People who have had a stroke or TIA are at higher risk of another.',
      prevention: L(
        'Do not smoke',
        'Eat a balanced, heart-healthy diet and keep a healthy weight',
        'Be physically active and cut down on alcohol',
        'Manage blood pressure, cholesterol and diabetes, and take prescribed medicines',
        'Manage stress'
      ),
      when_to_seek_care: `Call ${EMERGENCY} immediately if you think you or someone else is having a stroke, or if stroke signs appeared in the last 24 hours even if they have gone. Do not drive yourself to hospital. Every minute matters.`,
    },
    refs: [
      [NHS, 'Stroke - NHS', 'https://www.nhs.uk/conditions/stroke/'],
      [MLP, 'Stroke - MedlinePlus', 'https://medlineplus.gov/stroke.html'],
    ],
    related: [['hypertension', 'shared_risk_factors'], ['type-2-diabetes', 'shared_risk_factors'], ['coronary-artery-disease', 'shared_risk_factors']],
  },
  {
    name: 'Chronic Obstructive Pulmonary Disease (COPD)', slug: 'copd', category: 'respiratory', featured: false,
    aliases: ['COPD', 'emphysema', 'chronic bronchitis'],
    short: 'A group of long-term lung diseases that make breathing difficult and slowly get worse over time.',
    sections: {
      overview: 'COPD is a group of lung diseases that make it hard to breathe and get worse over time. It causes coughing and breathlessness. There is no cure, but treatment can ease symptoms, slow the condition and help prevent complications.',
      symptoms: L(
        'Shortness of breath, especially during activity such as walking uphill',
        'A cough that does not go away, often with mucus',
        'Frequent chest infections',
        'Wheezing, chest tightness and tiredness',
        'In severe cases, weight loss, weak muscles and swelling of the ankles, feet or legs'
      ) + '\n\nSymptoms usually begin gradually and may be mild or absent at first. Flare-ups can be set off by chest infections, smoke, strong smells, extreme weather, pollen or humidity.',
      causes: 'COPD is caused by long-term exposure to things that damage the lungs and airways. Cigarette smoke is the main cause; pipe, cigar and other tobacco smoke, secondhand smoke, air pollution, and chemical fumes or dust at work can also cause it. Rarely, an inherited condition called alpha-1 antitrypsin deficiency is the cause.',
      risk_factors: L(
        'Smoking now or in the past, the main risk factor',
        'Long-term exposure to secondhand smoke, air pollution, chemical fumes or dust, including at work',
        'Being 40 or older when symptoms start',
        'A childhood lung condition such as asthma, or regular exposure to others\' smoke as a child',
        'Genetic factors, including alpha-1 antitrypsin deficiency'
      ),
      types: L(
        'Emphysema: damage to the air sacs of the lungs',
        'Chronic bronchitis: long-term inflammation of the airway lining, with mucus',
        'Many people have both to different degrees'
      ),
      diagnosis: 'A doctor asks about symptoms, smoking and work history. A breathing test called spirometry is the key test. A chest X-ray or scan, blood tests and a test for alpha-1 antitrypsin deficiency may also be used.',
      treatment: L(
        'Stopping smoking is the most important step',
        'Avoiding smoke and other irritants, eating well and gentle regular exercise',
        'Inhalers that open the airways; some also contain steroids',
        'Medicines to thin mucus, and antibiotics for bacterial chest infections',
        'Vaccinations, such as flu and COVID-19 vaccines',
        'Pulmonary rehabilitation: exercise, education, nutrition and psychological support',
        'Oxygen therapy for people with low blood oxygen',
        'Surgery, or a lung transplant, in severe cases when other treatments have not worked'
      ),
      complications: 'People with COPD are more likely to get chest infections and can become seriously ill from flu and pneumonia. Severe disease can cause low blood oxygen, weight loss, muscle weakness and leg swelling. Living with COPD can also affect mood, and it is worth telling a doctor if it does.',
      prevention: L(
        'Not smoking is the main way to prevent COPD',
        'Avoid secondhand smoke, air pollution and chemical fumes or dust',
        'Keep up with flu and COVID-19 vaccination if you have COPD'
      ),
      when_to_seek_care: `See a doctor if you get breathless doing things that used to be easy, have a cough lasting 3 weeks or more, or keep getting chest infections. Seek urgent medical advice if you are more breathless than usual, cough up blood, or have pain or swelling in one leg. Call ${EMERGENCY} for severe difficulty breathing, a tight or heavy chest, pain spreading to the arms, back, neck or jaw, blue, grey or pale lips or skin, or sudden confusion.`,
    },
    refs: [
      [NHS, 'COPD - NHS', 'https://www.nhs.uk/conditions/chronic-obstructive-pulmonary-disease-copd/'],
      [MLP, 'COPD - MedlinePlus', 'https://medlineplus.gov/copd.html'],
    ],
    related: [['asthma', 'same_body_system'], ['tuberculosis', 'same_body_system'], ['pneumonia', 'same_body_system']],
  },
  {
    name: 'Pneumonia', slug: 'pneumonia', category: 'respiratory', featured: false,
    aliases: ['lung infection', 'chest infection', 'bacterial pneumonia', 'viral pneumonia'],
    short: 'An infection that inflames the air sacs in one or both lungs and can range from mild to life-threatening.',
    sections: {
      overview: 'Pneumonia is inflammation of the lungs, usually caused by an infection. The air sacs in one or both lungs can fill with fluid or pus. It can be mild or severe depending on the cause, a person\'s age and their general health. Babies, older people and people with heart or lung conditions are more likely to become seriously ill and may need hospital care.',
      symptoms: L(
        'Cough, which may bring up phlegm',
        'Fever and chills',
        'Shortness of breath',
        'Chest pain when breathing or coughing',
        'Tiredness, aching body and loss of appetite',
        'Nausea, vomiting or diarrhoea in some people'
      ) + '\n\nSymptoms can start suddenly or build over a few days. In older adults, confusion may be the main sign. Newborns and infants may show few signs, or may vomit, have a fever and cough, or seem unusually sluggish or restless.',
      causes: 'Pneumonia is usually caused by a bacterial or viral infection; bacteria are the most common cause. Viruses such as the flu virus, respiratory syncytial virus (RSV) and the virus that causes COVID-19 can cause it. Fungal pneumonia mostly affects people with chronic illness or a weakened immune system. Breathing in food, fluid or other material (aspiration) can also cause pneumonia.',
      risk_factors: L(
        'Very young children and adults aged 65 or older',
        'Smoking, heavy alcohol use and malnutrition',
        'Lung disease, a weakened immune system, or chronic conditions such as diabetes, heart failure or liver or kidney disease',
        'A recent cold or flu',
        'Trouble coughing or swallowing, for example after a stroke',
        'A hospital stay, especially in intensive care or on a ventilator'
      ),
      types: 'Pneumonia is described by its cause: bacterial, viral, fungal or aspiration pneumonia. It is also described by where it was caught, for example in the community or in hospital.',
      diagnosis: 'A doctor asks about symptoms and listens to the chest. A chest X-ray and blood tests are common. People who are very unwell, older or in hospital may have more tests, such as a sputum test, a chest CT scan, or a blood oxygen measurement.',
      treatment: L(
        'Bacterial pneumonia is treated with antibiotics; antibiotics do not work against viral pneumonia',
        'Some viral and fungal types are treated with antiviral or antifungal medicines',
        'At home: rest, drink plenty of fluids, and finish any antibiotics even if you feel better; do not smoke',
        'Hospital treatment may include oxygen and medicines given through a drip'
      ) + '\n\nMost people improve within a few weeks, though some take longer to recover fully.',
      complications: 'Pneumonia can lead to serious problems, including bacteria spreading into the bloodstream (which can cause septic shock), pus-filled pockets in the lungs (abscesses), fluid around the lungs, and kidney or respiratory failure.',
      prevention: L(
        'Vaccines against pneumococcal bacteria, flu and, where recommended, RSV and COVID-19 help protect against pneumonia, especially for older people and those at higher risk',
        'Wash hands regularly',
        'Do not smoke',
        'A healthy lifestyle helps the body fight infection'
      ),
      when_to_seek_care: `See a doctor promptly if you have a cough with yellow or green phlegm, chest pain when breathing or coughing, or feel short of breath. If you are on antibiotics and not better after 2 to 3 days, contact your doctor. Call ${EMERGENCY} if someone is struggling to breathe, choking, gasping or unable to speak, has blue, pale or blotchy skin, lips or tongue, coughs up blood, becomes suddenly confused, or if a baby cannot be woken or is floppy.`,
    },
    refs: [
      [NHS, 'Pneumonia - NHS', 'https://www.nhs.uk/conditions/pneumonia/'],
      [MLP, 'Pneumonia - MedlinePlus', 'https://medlineplus.gov/pneumonia.html'],
    ],
    related: [['copd', 'same_body_system'], ['influenza', 'commonly_discussed_together'], ['tuberculosis', 'same_body_system']],
  },
  {
    name: 'Heart Failure', slug: 'heart-failure', category: 'cardiovascular', featured: false,
    aliases: ['congestive heart failure', 'CHF', 'cardiac failure'],
    short: 'A long-term condition in which the heart cannot pump enough blood to meet the body\'s needs.',
    sections: {
      overview: 'Heart failure means the heart cannot pump enough oxygen-rich blood to meet the body\'s needs. It does not mean the heart has stopped or is about to stop. There is no cure, but treatment and lifestyle changes can ease symptoms and help people live with it for many years.',
      symptoms: L(
        'Breathlessness during everyday activity or when lying down',
        'Tiredness and weakness',
        'Swelling of the feet, ankles, legs or abdomen, and weight gain from fluid',
        'Light-headedness or dizziness',
        'A cough, sometimes with frothy pink phlegm',
        'Needing to pass urine often, nausea and loss of appetite'
      ) + '\n\nEarly on there may be no symptoms or only mild ones, and they tend to get worse over time.',
      causes: 'Heart failure can start suddenly after a heart attack, an infection or injury to the heart muscle, or develop slowly from long-term strain such as high blood pressure or coronary artery disease. Other causes include heart valve disease, disease of the heart muscle (cardiomyopathy), irregular heart rhythms, congenital heart defects, diabetes, severe lung disease, obesity, kidney disease, anaemia and thyroid problems.',
      risk_factors: L(
        'Age 65 or older',
        'High blood pressure, coronary artery disease, previous heart attack and diabetes',
        'Smoking, heavy alcohol use, illegal drug use, a diet high in fat, cholesterol and salt, and too little exercise',
        'Overweight or obesity',
        'A family history of heart failure',
        'Sleep apnoea, kidney disease, anaemia, thyroid disease, and some cancer treatments'
      ),
      types: L(
        'Left-sided heart failure: the left side cannot pump enough blood to the body; this is the more common kind',
        'Right-sided heart failure: the right side cannot pump enough blood to the lungs; it can follow long-term left-sided failure'
      ),
      diagnosis: 'A doctor asks about symptoms and medical and family history and examines you. Blood tests (including a test called BNP), an ECG, an echocardiogram, a chest X-ray and sometimes an MRI scan help confirm it. You may be referred to a heart specialist (cardiologist).',
      treatment: 'Treatment aims to ease symptoms, slow the condition and help people live longer with fewer symptoms. It is usually lifelong.\n\n' + L(
        'Medicines such as diuretics (to remove excess fluid), medicines that widen blood vessels and medicines that slow the heart',
        'Eating less salt, controlling fluid intake, stopping smoking, staying active and managing stress',
        'Treating conditions that make heart failure worse',
        'Procedures and devices, such as repairing blocked arteries or valves, a pacemaker or an implanted defibrillator',
        'Cardiac rehabilitation, which combines supervised exercise, education and support',
        'A heart transplant or heart pump in severe cases when other treatments fail'
      ),
      complications: 'Heart failure can cause fluid in and around the lungs, kidney or liver damage, poor appetite and malnutrition, irregular heartbeat and sudden cardiac arrest. It can also worsen suddenly, so symptoms need to be watched closely.',
      prevention: L(
        'Manage conditions that raise the risk, such as high blood pressure, diabetes and coronary artery disease',
        'Eat a healthy diet, keep a healthy weight, be active, avoid smoking and limit alcohol',
        'If you already have heart failure: take medicines as prescribed, weigh yourself regularly (sudden weight gain can signal fluid build-up) and keep up with recommended vaccines such as the flu vaccine'
      ),
      when_to_seek_care: `See a doctor if you have symptoms of heart failure. Seek urgent medical advice if you become breathless when lying down or during everyday activity, cough up frothy pink phlegm, or gain weight suddenly. Call ${EMERGENCY} for severe difficulty breathing, blue, grey or pale lips or skin, or if someone has passed out and is not responding normally.`,
    },
    refs: [
      [NHS, 'Heart failure - NHS', 'https://www.nhs.uk/conditions/heart-failure/'],
      [MLP, 'Heart Failure - MedlinePlus', 'https://medlineplus.gov/heartfailure.html'],
    ],
    related: [['hypertension', 'shared_risk_factors'], ['coronary-artery-disease', 'shared_risk_factors'], ['type-2-diabetes', 'shared_risk_factors']],
  },
  {
    name: 'Hepatitis B', slug: 'hepatitis-b', category: 'infectious', featured: false,
    aliases: ['hep B', 'HBV', 'hepatitis B virus infection', 'liver infection'],
    short: 'A viral infection of the liver, spread through blood and body fluids, that can be short-term or long-term.',
    sections: {
      overview: 'Hepatitis B is a viral infection of the liver. It can be short-term (acute) or long-term (chronic). Most adults recover fully from an acute infection, which usually clears within a few months. An infection that lasts more than 6 months is called chronic. Vaccination has made it uncommon in many countries, but it is more common in parts of Africa, Asia and the Pacific, the Middle East, South America and southern and eastern Europe.',
      symptoms: L(
        'Many people have no symptoms or only mild ones',
        'Fever and tiredness',
        'Pain in the upper belly, nausea or vomiting, loss of appetite',
        'Yellowing of the skin and eyes (jaundice)',
        'Dark urine and pale or grey stools',
        'Joint pain or an itchy rash in some people'
      ) + '\n\nA chronic infection may cause no symptoms for years, until complications appear.',
      causes: 'It is caused by the hepatitis B virus, which spreads through blood and other body fluids. This can happen through unprotected sex, sharing needles or other injecting equipment, needlestick injuries, unsterilised tattoo, piercing, medical or dental equipment, blood transfusion where blood is not screened, and from mother to baby during birth.',
      risk_factors: L(
        'Being born to a mother who has hepatitis B',
        'Sharing needles or injecting equipment',
        'Sexual contact with an infected person, especially without a condom',
        'Living with someone who is infected and sharing razors, toothbrushes or nail clippers',
        'Working in health care or other jobs with exposure to blood',
        'Being on kidney dialysis, or having HIV, hepatitis C, diabetes or liver or kidney disease',
        'Travelling to, or living in, areas where hepatitis B is common'
      ),
      types: 'Acute hepatitis B is short-term. Chronic hepatitis B lasts longer than 6 months.',
      diagnosis: 'A doctor asks about symptoms and risks, examines you and arranges blood tests, including tests for hepatitis B virus and liver function tests. People with a long-term infection are referred to a liver specialist.',
      treatment: L(
        'Acute infection usually needs no specific treatment; rest, plenty of fluids and avoiding alcohol help, and medicines may be given for symptoms such as nausea or pain',
        'Chronic infection: antiviral medicines may be used if tests show the virus may be damaging the liver',
        'There is no known cure for chronic hepatitis B, but treatment controls the virus, and regular check-ups with a liver specialist are needed'
      ),
      complications: 'Babies, children and people with weakened immune systems are more likely to develop a chronic infection. Chronic hepatitis B can lead to scarring of the liver (cirrhosis), liver cancer and liver failure. Acute infection can rarely cause liver failure. The virus can reactivate later in some people who were infected before.',
      prevention: L(
        'Vaccination is the best protection; in many countries it is given to babies as part of routine vaccination, and to adults who are at higher risk',
        'Use condoms',
        'Do not share needles, razors, toothbrushes or nail clippers',
        'Use gloves when touching blood or open sores, and use sterile equipment for tattoos and piercings',
        'After possible contact with the virus, see a doctor promptly: the vaccine, and sometimes an antibody injection, works best when given quickly'
      ),
      when_to_seek_care: 'See a doctor if you think you might have hepatitis B or are at higher risk, even without symptoms, because testing is advised for people at risk. See a doctor straight away after any possible contact with the virus, such as a needlestick injury or unprotected sex with an infected person. People with chronic hepatitis B need regular check-ups with a liver specialist.',
    },
    refs: [
      [NHS, 'Hepatitis B - NHS', 'https://www.nhs.uk/conditions/hepatitis-b/'],
      [MLP, 'Hepatitis B - MedlinePlus', 'https://medlineplus.gov/hepatitisb.html'],
    ],
    related: [['chronic-kidney-disease', 'commonly_discussed_together']],
  },
  {
    name: 'Urinary Tract Infection (UTI)', slug: 'urinary-tract-infection', category: 'kidney-urinary', featured: false,
    aliases: ['UTI', 'bladder infection', 'cystitis', 'urine infection', 'kidney infection'],
    short: 'An infection in any part of the urinary system, most often the bladder, usually caused by bacteria.',
    sections: {
      overview: 'The urinary tract includes the kidneys, the tubes that carry urine to the bladder (ureters), the bladder and the urethra. A urinary tract infection (UTI) can affect the bladder (cystitis), the urethra or the kidneys. Anyone can get one, but about four times as many women as men are affected.',
      symptoms: L(
        'Pain or burning when passing urine',
        'Needing to pass urine more often or more urgently, including at night',
        'Cloudy, strong-smelling or reddish urine, or blood in the urine',
        'Pain low in the belly, or in the back below the ribs',
        'Fever, shivering, tiredness or weakness',
        'Children may have a fever, be irritable, vomit, feed poorly or start wetting the bed',
        'Older or frail people may become confused or agitated, or have worse incontinence'
      ),
      causes: 'UTIs are usually caused by bacteria from the bowel entering the urinary tract through the urethra. Women have a shorter urethra, which makes it easier for bacteria to reach the bladder.',
      risk_factors: L(
        'Pregnancy and menopause',
        'Blockages such as kidney stones, or not emptying the bladder fully (for example with an enlarged prostate)',
        'Using a urinary catheter',
        'A weakened immune system, diabetes or spinal cord injury',
        'Wiping back to front, and using spermicide with contraception',
        'Not drinking enough fluids'
      ),
      types: L(
        'Cystitis: infection of the bladder',
        'Urethritis: infection of the urethra',
        'Kidney infection (pyelonephritis): infection that has reached the kidneys, which is more serious',
        'Recurrent UTIs: two within 6 months or three within 12 months'
      ),
      diagnosis: 'A doctor may diagnose a UTI from symptoms and a urine test; a urine test is not always needed. A urine culture can identify the bacteria. Further tests, such as imaging of the urinary tract, may be used for repeated or complicated infections.',
      treatment: L(
        'Treatment is usually a short course of antibiotics, though they are not always needed for mild symptoms; always finish a prescribed course',
        'Drink enough fluids to pass pale urine regularly, and painkillers can ease discomfort',
        'Fruit juice, coffee and alcohol can irritate the bladder; cranberry drinks and cystitis sachets have not been shown to help once an infection has started',
        'For repeated infections a doctor may suggest a different or long-term low-dose antibiotic, vaginal oestrogen after menopause, or a specialist referral'
      ),
      complications: 'A kidney infection can be serious and, if not treated, can lead to sepsis.',
      prevention: L(
        'Wipe from front to back and keep the genital area clean and dry',
        'Drink plenty of fluids and do not hold urine in',
        'Pass urine soon after sex',
        'Change incontinence pads promptly and wear cotton underwear',
        'Avoid scented soaps around the genitals and spermicidal lubricants'
      ),
      when_to_seek_care: `See a doctor if you think you have a UTI. Get medical help promptly if you are pregnant, are a man, have diabetes, use a catheter, have a weakened immune system, are 65 or older, or are looking after a child. Also seek help promptly for a high or very low temperature or shivering, back or lower belly pain, blood in the urine, symptoms that get worse quickly, or no improvement within 48 hours of starting treatment. Call ${EMERGENCY} if someone with a UTI is confused, drowsy or has difficulty speaking.`,
    },
    refs: [
      [NHS, 'Urinary tract infections (UTIs) - NHS', 'https://www.nhs.uk/conditions/urinary-tract-infections-utis/'],
      [MLP, 'Urinary Tract Infections - MedlinePlus', 'https://medlineplus.gov/urinarytractinfections.html'],
    ],
    related: [['kidney-stones', 'same_body_system'], ['chronic-kidney-disease', 'same_body_system'], ['type-2-diabetes', 'shared_risk_factors']],
  },
  {
    name: 'Kidney Stones', slug: 'kidney-stones', category: 'kidney-urinary', featured: false,
    aliases: ['renal stones', 'renal calculi', 'urolithiasis', 'stone in kidney'],
    short: 'Hard lumps that form in the kidneys from substances in the urine and can cause severe pain.',
    sections: {
      overview: 'Kidney stones are hard lumps that form in the kidney from chemicals found in urine. They range in size from a grain of sand to a pearl. Small stones often cause no symptoms and pass unnoticed in the urine. Larger stones can be very painful, and a stone that gets stuck can block the flow of urine.',
      symptoms: L(
        'Pain that usually starts in the side of the belly or lower back, and may spread to the groin; it can come and go and range from mild to severe',
        'Blood in the urine, or cloudy or foul-smelling urine',
        'Burning when passing urine, or needing to pass urine often',
        'Nausea or vomiting',
        'Fever or feeling hot, cold or shivery'
      ),
      causes: 'Stones form when chemicals in the urine build up and form hard lumps in the kidney. Not drinking enough water, certain medical conditions that raise levels of some chemicals in the body, and some medicines can contribute.',
      risk_factors: L(
        'Not drinking enough fluids',
        'A diet high in protein and low in fibre, and too much salt',
        'Being inactive or bed-bound',
        'Frequent kidney or urine infections',
        'Having had kidney stones before, or a close family member who has',
        'Certain medicines and medical conditions'
      ),
      diagnosis: 'A doctor asks about symptoms, medicines, diet and family history. Urine and blood tests are common. For severe pain, a scan may be done: a CT scan for most adults, and an ultrasound for pregnant women and children.',
      treatment: L(
        'Most stones can be managed at home with plenty of fluids and medicines for pain and nausea, although passing a stone can take weeks',
        'Passing the stone into a container may be suggested so it can be examined',
        'Larger stones may need a procedure, such as shock-wave therapy to break the stone up, a thin telescope passed up the urethra, or a small cut in the back to remove it'
      ),
      complications: 'A stone that does not pass can block the flow of urine and cause severe pain. Stones can come back.',
      prevention: L(
        'Drink plenty of water; the NHS suggests about 2.5 to 3 litres a day for adults',
        'Pale urine is a sign you are drinking enough; dark urine suggests dehydration',
        'Limit fizzy, caffeinated and alcoholic drinks, and keep salt low',
        'Do not make big changes to your diet without speaking to a doctor'
      ),
      when_to_seek_care: 'Get urgent medical help if you think you have kidney stones and have severe pain that will not settle, a high temperature or feel hot, cold or shivery, blood in your urine, or are vomiting. Larger stones that cause symptoms need to be checked promptly by a healthcare professional.',
    },
    refs: [
      [NHS, 'Kidney stones - NHS', 'https://www.nhs.uk/conditions/kidney-stones/'],
      [MLP, 'Kidney Stones - MedlinePlus', 'https://medlineplus.gov/kidneystones.html'],
    ],
    related: [['urinary-tract-infection', 'same_body_system'], ['chronic-kidney-disease', 'same_body_system'], ['gout', 'commonly_discussed_together']],
  },
  {
    name: 'Obesity', slug: 'obesity', category: 'endocrine', featured: false,
    aliases: ['overweight', 'excess weight', 'high BMI', 'weight gain'],
    short: 'Having more body fat than the body needs, which raises the risk of many long-term health problems.',
    sections: {
      overview: 'Overweight and obesity mean having more body fat than the body needs. Obesity is described as a disease of excess body fat. It can lead to serious health problems, but lifestyle changes and treatment can help.\n\nBody mass index (BMI) is the usual measure. For most adults a BMI of 25 to 29.9 is overweight and 30 or more is obese; for people of South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean background, lower cut-offs apply (23 to 27.4 overweight, 27.5 or more obese). BMI cannot tell muscle from fat, so waist size is also useful: keeping your waist to less than half your height is advised.',
      symptoms: 'Obesity itself is not a set of symptoms, but living with excess weight can cause everyday problems:\n\n' + L(
        'Breathlessness and difficulty moving around',
        'Tiredness',
        'Joint and back pain',
        'Snoring',
        'Low mood or depression'
      ),
      causes: 'Weight gain happens over time when the calories taken in from food and drink are more than the body uses through physical activity and daily living. The extra energy is stored as fat. The right balance is different for each person.',
      risk_factors: L(
        'Eating and drinking more than the body needs, especially high-fat and high-sugar foods, and low physical activity',
        'Genes that make weight gain more likely, age, sex, and ethnic background',
        'Conditions such as an underactive thyroid, polycystic ovary syndrome and Cushing\'s syndrome',
        'Some medicines, including certain steroids, antidepressants and beta blockers',
        'Eating disorders or mental health conditions such as depression, and health conditions or disabilities that limit activity',
        'Menopause'
      ),
      diagnosis: 'BMI is calculated from height and weight, and waist size or waist-to-height ratio is checked. A doctor may ask about weight history, past attempts to lose weight and activity levels, examine you, and arrange tests for related conditions.',
      treatment: L(
        'Lifestyle first: taking in fewer calories than you use and being more active',
        'Weight-management programmes, which can include coaching, group support, cognitive behavioural therapy and healthy-eating advice',
        'Counselling or support groups',
        'Weight-loss medicines, used together with diet and exercise',
        'Weight-loss (bariatric) surgery for people who meet the criteria, usually a higher BMI, or a lower BMI together with conditions such as type 2 diabetes or high blood pressure'
      ) + '\n\nLosing 5 to 10% of body weight can improve health and help delay or prevent related diseases.',
      complications: L(
        'Type 2 diabetes, high blood pressure, heart disease and stroke',
        'Osteoarthritis and fatty liver disease',
        'Sleep apnoea and metabolic syndrome',
        'Some cancers, including breast, womb and bowel cancer',
        'Pregnancy and fertility problems',
        'The NHS notes obesity is likely to shorten life expectancy'
      ),
      prevention: L(
        'Eat a healthy, balanced diet with plenty of fruit and vegetables and fewer high-fat and sugary foods',
        'Be physically active; the NHS suggests 45 to 60 minutes a day, which can be split into shorter sessions',
        'Cut down on alcohol, which is high in calories',
        'Aim to lose weight steadily, about 0.5 to 1 kg a week',
        'Set realistic goals and weigh yourself regularly'
      ),
      when_to_seek_care: 'See a doctor if your BMI is in the overweight or obese range and you want help losing weight, if your waist is more than half your height, or if you have pre-diabetes, diabetes, high blood pressure, high cholesterol, joint pain, sleep apnoea or heart disease. Also see a doctor if you have a family history of obesity, or have or suspect an eating disorder such as binge eating.',
    },
    refs: [
      [NHS, 'Overweight and obesity in adults - NHS', 'https://www.nhs.uk/conditions/obesity/'],
      [MLP, 'Obesity - MedlinePlus', 'https://medlineplus.gov/obesity.html'],
    ],
    related: [['type-2-diabetes', 'shared_risk_factors'], ['hypertension', 'shared_risk_factors'], ['osteoarthritis', 'shared_risk_factors']],
  },
  {
    name: 'Rheumatoid Arthritis', slug: 'rheumatoid-arthritis', category: 'musculoskeletal', featured: false,
    aliases: ['RA', 'autoimmune arthritis', 'inflammatory arthritis'],
    short: 'A long-term autoimmune condition that causes pain, swelling and stiffness in the joints.',
    sections: {
      overview: 'Rheumatoid arthritis (RA) is a long-term autoimmune condition that causes pain, swelling and stiffness in the joints. It usually starts in the hands, feet and wrists, though any joint can be affected. Symptoms come in flares, which are hard to predict. There is no cure, but early diagnosis and treatment can reduce flares and limit joint damage. It differs from osteoarthritis, which is more often linked to age.',
      symptoms: L(
        'Joint pain and stiffness, usually worse in the morning or after rest; morning stiffness often lasts longer than 30 minutes',
        'Swollen, warm, red and tender joints, usually on both sides of the body',
        'Firm lumps under the skin near joints (rheumatoid nodules)',
        'Tiredness, fever, poor appetite and weight loss',
        'Dry eyes, or chest pain if the heart or lungs are involved'
      ) + '\n\nSymptoms can build over weeks, and may come and go.',
      causes: 'RA is an autoimmune condition: the immune system attacks the lining of the joints (the synovium), causing inflammation. Over time this can damage nearby bone, cartilage, tendons and ligaments, and the joint can lose its shape. The trigger is not known.',
      risk_factors: L(
        'Being female',
        'A family history of RA, although genes play only a small part',
        'Smoking, which raises both the risk and the severity',
        'Older age, obesity, gum disease and lung disease'
      ),
      diagnosis: 'There is no single test, and diagnosis can be difficult early on. A doctor asks about symptoms and family history, examines the joints, and usually refers you to a rheumatologist. Blood tests (including inflammation markers, rheumatoid factor and anti-CCP antibodies) and imaging such as X-ray or ultrasound help. A positive result for these antibodies is common but not definitive.',
      treatment: 'There is no cure, but treatment can slow the disease and prevent damage.\n\n' + L(
        'Disease-modifying medicines (DMARDs) are usually the first treatment and take months to work',
        'Biological medicines, given by injection, and other newer medicines when DMARDs alone are not enough',
        'Painkillers, anti-inflammatory medicines and short-term steroids for flares',
        'Physiotherapy, occupational therapy and foot care',
        'Surgery for severe joint damage, including joint replacement',
        'Staying active, keeping a healthy weight, avoiding joint injury and stopping smoking'
      ),
      complications: L(
        'Joint damage and deformity, sometimes needing surgery',
        'Inflammation in other organs, including the lungs, heart and eyes',
        'Higher risk of heart attack and stroke',
        'Carpal tunnel syndrome',
        'Spinal problems at the top of the spine that can damage the spinal cord if not treated'
      ) + '\n\nGood control of RA lowers the risk of complications.',
      prevention: 'The pages do not describe a way to prevent RA itself. Keeping the disease well controlled, not smoking, eating a balanced diet and exercising regularly help reduce complications such as heart disease.',
      when_to_seek_care: 'See a doctor if you have symptoms of RA. Early diagnosis and treatment matter.',
    },
    refs: [
      [NHS, 'Rheumatoid arthritis - NHS', 'https://www.nhs.uk/conditions/rheumatoid-arthritis/'],
      [MLP, 'Rheumatoid Arthritis - MedlinePlus', 'https://medlineplus.gov/rheumatoidarthritis.html'],
    ],
    related: [['osteoarthritis', 'same_body_system'], ['gout', 'same_body_system']],
  },
  {
    name: 'Gout', slug: 'gout', category: 'musculoskeletal', featured: false,
    aliases: ['gouty arthritis', 'uric acid arthritis', 'high uric acid'],
    short: 'A form of arthritis that causes sudden, severe joint pain, redness and swelling because of uric acid crystals.',
    sections: {
      overview: 'Gout is a common inflammatory arthritis that causes sudden, severe pain, swelling and redness in one or more joints, often the big toe. Attacks usually last 1 to 2 weeks and then improve. Without treatment, attacks can become more frequent and longer, and can cause lasting joint damage. With early diagnosis and treatment, gout is one of the more controllable forms of arthritis.',
      symptoms: L(
        'Sudden, severe pain in a joint, most often the big toe, but also the foot, ankle, hand, wrist, elbow or knee',
        'Hot, swollen, red skin over the joint (redness can be harder to see on brown or black skin)',
        'Attacks often begin suddenly at night, usually in one joint at a time',
        'Usually no symptoms between attacks',
        'Over time, hard lumps of uric acid (tophi) may form under the skin, for example on the ears, fingers or elbows'
      ),
      causes: 'Gout is caused by too much uric acid in the blood. The uric acid forms needle-like crystals in the joints, which causes pain and inflammation. The body makes uric acid when it breaks down substances called purines, which are also found in some foods. The kidneys normally remove uric acid in urine; gout develops when more is made than is removed.',
      risk_factors: L(
        'Being male, and older age',
        'Being overweight or obese',
        'Drinking alcohol',
        'A family history of gout',
        'Certain medicines, such as diuretics (water tablets) and low-dose aspirin',
        'High blood pressure, kidney problems, diabetes, high cholesterol and other long-term conditions',
        'A diet high in purine-rich foods such as red and organ meats and some seafood, and sugary drinks'
      ) + '\n\nAn attack can be triggered by illness or fever, heavy drinking or a large meal, dehydration, joint injury or certain medicines.',
      diagnosis: 'A doctor asks about symptoms, diet and alcohol, and examines the joint. A blood test measures uric acid, and a sample of fluid from the joint can be checked under a microscope for crystals. Scans such as ultrasound or CT may be used if the diagnosis is unclear, and some people are referred to a rheumatologist.',
      treatment: L(
        'During an attack: anti-inflammatory painkillers such as ibuprofen, or steroids if these do not help; start treatment as soon as an attack begins',
        'Self-care: rest and raise the joint, cool it with ice wrapped in a towel for up to 20 minutes, drink water and keep bedding off the joint',
        'To prevent attacks: lifestyle changes and, for frequent attacks or high uric acid, a medicine that lowers uric acid, taken regularly even when there are no symptoms',
        'Reviewing medicines that raise uric acid with your doctor'
      ),
      complications: L(
        'Joint damage',
        'Tophi (uric acid lumps under the skin)',
        'Kidney stones',
        'Chronic arthritis, which is rare'
      ),
      prevention: L(
        'Lose weight if overweight, but avoid crash diets',
        'Eat a healthy diet and limit purine-rich foods, sugary drinks and snacks',
        'Limit alcohol; the NHS advises alcohol-free days each week and no more than 14 units a week',
        'Stay hydrated and exercise regularly, avoiding heavy strain on the joints',
        'Do not smoke'
      ),
      when_to_seek_care: 'See a doctor if you have symptoms of gout for the first time, or if your gout is not controlled by your usual treatment. Seek urgent medical advice if a joint becomes suddenly more painful and swollen together with a high temperature, feeling hot, cold or shivery, or nausea, because this can be a sign of joint infection.',
    },
    refs: [
      [NHS, 'Gout - NHS', 'https://www.nhs.uk/conditions/gout/'],
      [MLP, 'Gout - MedlinePlus', 'https://medlineplus.gov/gout.html'],
    ],
    related: [['rheumatoid-arthritis', 'same_body_system'], ['osteoarthritis', 'same_body_system'], ['kidney-stones', 'commonly_discussed_together'], ['obesity', 'shared_risk_factors']],
  },
  {
    name: 'Influenza (Flu)', slug: 'influenza', category: 'infectious', featured: false,
    aliases: ['flu', 'seasonal flu', 'influenza virus infection'],
    short: 'A contagious respiratory illness caused by flu viruses, ranging from mild to severe.',
    sections: {
      overview: 'Influenza (flu) is a respiratory infection caused by flu viruses. It can be mild, but it can also be serious or even fatal, especially in older adults, newborns and people with certain long-term illnesses. Most people recover on their own, but flu can make some people seriously ill. "Stomach flu" is a different illness (gastroenteritis) and is not caused by flu viruses.',
      symptoms: L(
        'A sudden high temperature or chills',
        'Aching body and tiredness',
        'Dry cough, sore throat, headache and runny or stuffy nose',
        'Loss of appetite and trouble sleeping',
        'Vomiting and diarrhoea, more often in children'
      ) + '\n\nFlu usually comes on within hours and is more severe than a cold, which builds up over a day or two, rarely causes a fever and mostly affects the nose and throat.',
      causes: 'Flu spreads from person to person through droplets from coughs, sneezes or talking. Less often, it spreads by touching a contaminated surface and then the mouth, nose or eyes. It is most contagious in the first few days of illness.',
      risk_factors: 'People more likely to develop complications include:\n\n' + L(
        'Adults aged 65 or older and children under 5',
        'Pregnant women and people who have recently given birth',
        'People with long-term conditions such as asthma, diabetes, or heart, lung, kidney or liver disease',
        'People with a weakened immune system'
      ),
      diagnosis: 'A doctor asks about symptoms and may swab the nose or throat for testing. Rapid tests give results in about 15 to 20 minutes but are less accurate than other tests.',
      treatment: L(
        'Most people recover without medical care: stay at home, rest and drink plenty of fluids',
        'Paracetamol or ibuprofen can ease fever and aches; do not give aspirin to children under 16',
        'Antiviral medicines can make flu milder and shorter and help prevent complications; they work best if started within about 2 days of symptoms and are mainly used for people at higher risk',
        'Antibiotics do not treat flu because it is caused by a virus'
      ),
      complications: 'Flu can lead to bronchitis, ear and sinus infections and pneumonia. Less often it can cause inflammation of the heart, brain or muscles. It can also make long-term conditions such as asthma worse.',
      prevention: L(
        'A yearly flu vaccine is the best protection',
        'Wash your hands often with soap and water',
        'Cover your mouth and nose when coughing or sneezing, and bin used tissues quickly',
        'Stay at home and avoid contact with others when you are unwell'
      ),
      when_to_seek_care: `See a doctor promptly if you are in a higher-risk group, are pregnant, are worried about a child, feel very unwell, are short of breath, or your symptoms have not improved after 7 days. Call ${EMERGENCY} for sudden chest pain, severe difficulty breathing (gasping, choking or being unable to speak), or coughing up blood. Do not drive yourself to hospital.`,
    },
    refs: [
      [NHS, 'Flu - NHS', 'https://www.nhs.uk/conditions/flu/'],
      [MLP, 'Flu - MedlinePlus', 'https://medlineplus.gov/flu.html'],
    ],
    related: [['common-cold', 'same_body_system'], ['pneumonia', 'commonly_discussed_together'], ['asthma', 'commonly_discussed_together']],
  },
  {
    name: 'Peptic Ulcer', slug: 'peptic-ulcer', category: 'digestive', featured: false,
    aliases: ['stomach ulcer', 'gastric ulcer', 'duodenal ulcer'],
    short: 'A sore in the lining of the stomach or the first part of the small intestine, most often caused by H. pylori infection or painkillers.',
    sections: {
      overview: 'A peptic ulcer is a sore in the lining of the stomach (gastric ulcer) or in the duodenum, the first part of the small intestine (duodenal ulcer). Ulcers can be serious, but most people recover with treatment. Untreated ulcers get worse.',
      symptoms: L(
        'Upper belly pain, often burning, which may be worse at night and may come and go over days or weeks',
        'Pain that starts between meals or at night and is briefly relieved by eating or antacids',
        'Indigestion, heartburn, bloating, feeling or being sick',
        'Loss of appetite, feeling full quickly, unintended weight loss and constant tiredness'
      ),
      causes: 'Stomach acid damages the lining of the stomach or duodenum. The main causes are infection with Helicobacter pylori (H. pylori) bacteria and regular use of anti-inflammatory painkillers (NSAIDs) such as aspirin or ibuprofen. Stress and spicy food do not cause ulcers, though they may make them worse.',
      risk_factors: L(
        'H. pylori infection',
        'Regular use of NSAID painkillers',
        'Smoking',
        'Increasing age'
      ),
      types: L('Stomach (gastric) ulcer', 'Duodenal ulcer'),
      diagnosis: 'Tests for H. pylori include a breath test, a stool test and a blood test. A gastroscopy (endoscopy), in which a thin flexible camera is passed into the stomach, can show the ulcer. An X-ray after swallowing a contrast drink may also be used.',
      treatment: L(
        'Antibiotics to kill H. pylori, if present',
        'Medicines that reduce stomach acid, such as proton pump inhibitors, usually for between a week and a couple of months',
        'Stopping or changing any medicines that make ulcers worse, as advised by a doctor',
        'Stopping smoking, avoiding alcohol and managing stress',
        'Follow-up tests to check the infection has cleared',
        'Surgery if an ulcer does not heal'
      ) + '\n\nAntacids and milk can relieve pain briefly but do not heal an ulcer.',
      complications: L(
        'Bleeding from the stomach or intestine, which can lead to anaemia',
        'A hole through the stomach wall, causing a serious infection of the belly lining (peritonitis)',
        'Untreated H. pylori infection raises the risk of stomach cancer'
      ),
      prevention: L(
        'Avoid anti-inflammatory painkillers unless a doctor has advised them',
        'Do not smoke and limit alcohol',
        'Eat smaller meals, avoid eating just before bed, and keep a healthy weight',
        'Avoid foods and drinks that trigger your symptoms',
        'Manage stress'
      ),
      when_to_seek_care: `See a doctor if indigestion does not clear with treatment or belly pain keeps coming back. Seek urgent medical advice for worsening pain, loss of appetite, feeling full after small amounts, unintended weight loss, painful or difficult swallowing or persistent vomiting. Call ${EMERGENCY} if you vomit bright red blood or material that looks like coffee grounds, pass black sticky stools or blood in the stool, or have severe belly pain or sudden chest pain.`,
    },
    refs: [
      [NHS, 'Stomach ulcer - NHS', 'https://www.nhs.uk/conditions/stomach-ulcer/'],
      [MLP, 'Peptic Ulcer - MedlinePlus', 'https://medlineplus.gov/pepticulcer.html'],
    ],
    related: [['gerd', 'same_body_system'], ['anaemia', 'commonly_discussed_together']],
  },
  {
    name: 'Rabies', slug: 'rabies', category: 'infectious', featured: false,
    aliases: ['rabies virus infection'],
    short: 'A rare but almost always fatal viral infection caught from the bite or scratch of an infected animal, preventable with prompt treatment.',
    sections: {
      overview: 'Rabies is a rare but very serious infection, usually caught from a bite or scratch from an infected animal. Once symptoms appear it is almost always fatal, but vaccination and early treatment after a possible exposure can prevent it. It is found worldwide, and the risk is higher in parts of Asia, Africa and Central and South America.',
      symptoms: L(
        'Numbness or tingling where you were bitten or scratched',
        'Hallucinations',
        'Feeling very anxious or very energetic',
        'Difficulty swallowing or breathing',
        'Paralysis (being unable to move)'
      ) + '\n\nSymptoms usually appear 3 to 12 weeks after exposure, but can appear after a few days or not for several months or years. Once symptoms appear, rabies is almost always fatal.',
      causes: 'Rabies is spread by mammals such as dogs, bats, raccoons and foxes. You can catch it from a bite or scratch from an infected animal, or if an infected animal licks your eyes, nose, mouth or a wound. Animals with rabies may show no signs of illness.',
      risk_factors: L(
        'Travel to parts of the world where rabies is more common, especially staying abroad for more than a month',
        'Outdoor activities that bring you into contact with animals',
        'Touching or going near wild or stray animals, even if they seem well',
        'Jobs that involve contact with animals that may carry rabies'
      ),
      treatment: 'Rabies cannot be treated once symptoms appear, so treatment is given quickly after a possible exposure.\n\n' + L(
        'Wash the bite or scratch straight away with soap and water',
        'Get medical help immediately; treatment usually involves a course of rabies vaccine doses and, in some cases, an injection of rabies antibodies (immunoglobulin)',
        'This treatment is very effective if started quickly, including for people who have already been vaccinated'
      ),
      complications: 'Rabies is almost always fatal once symptoms appear.',
      prevention: L(
        'Avoid touching or approaching wild or stray animals, and do not feed animals',
        'If you are travelling, get health advice well before you go; the rabies vaccine may be recommended',
        'Wash any bite or scratch with soap and water and get medical help immediately'
      ),
      when_to_seek_care: 'Get medical help immediately if you are bitten or scratched by an animal, or if an animal licks your eyes, nose, mouth or a wound, especially abroad. Do not wait until you return home. If you were treated abroad, see a doctor when you return to check whether you need more treatment.',
    },
    refs: [
      [NHS, 'Rabies - NHS', 'https://www.nhs.uk/conditions/rabies/'],
    ],
    related: [],
  },
];
