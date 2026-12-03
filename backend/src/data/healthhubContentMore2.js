// HealthHub additional articles, batch 2 (original MediRaksha wording).
//
// Method: each article was written ONLY from the content of the cited NHS and MedlinePlus pages, read
// when this file was written. Nothing was added from memory. Where the sources were silent on a heading,
// the heading is omitted rather than filled in. No doses are given anywhere. Sources are linked, never
// copied (licence_status = 'link_only').
//
// - UK/US-specific services and schedules are described generally; emergency wording says
//   "your local emergency number (112 in India)".
// - Section format: paragraphs separated by a blank line; lines starting with "- " are bullets.
// - Not included: chikungunya (the WHO fact sheet could not be read) and any condition whose pages failed.

const NHS = 'NHS (UK National Health Service)';
const MLP = 'MedlinePlus (U.S. National Library of Medicine)';
const L = (...items) => items.map((i) => `- ${i}`).join('\n');
const EMERGENCY = 'your local emergency number (112 in India)';
const nhs = (title, url) => [NHS, title, url];
const mlp = (title, url) => [MLP, title, url];

export const MORE_CONDITIONS_2 = [
  {
    name: 'Hepatitis A', slug: 'hepatitis-a', category: 'infectious', featured: false,
    aliases: [],
    short: 'A short-term liver infection caused by a virus that spreads through stool, usually from unclean water or food.',
    sections: {
      overview: 'Hepatitis A is a liver infection caused by a virus that passes out of the body in stool. It is usually short-term, and most people recover within a few months. Many children and some adults have only mild symptoms or none at all.',
      symptoms: L(
        'Fever, tiredness, headache, and muscle or joint pain',
        'Nausea or vomiting, pain in the upper tummy, diarrhoea or constipation, and loss of appetite',
        'Pale or grey stools, dark urine and itchy skin',
        'Yellowing of the skin and whites of the eyes (jaundice) and sometimes a raised rash'
      ) + '\n\nSymptoms usually start 2 to 7 weeks after infection and usually last under 2 months, although some people are ill for up to 6 months.',
      causes: 'The virus spreads through stool. People catch it by drinking unclean water, eating food that was washed or grown in unclean water, eating food handled by an infected person, or through close physical contact with an infected person, including sex and sharing drug needles.',
      risk_factors: L(
        'Travelling to or living in places where hepatitis A is common, including parts of Africa, Asia, the Middle East, and Central and South America',
        'Living with or caring for an infected person, or sex with an infected person',
        'Drug use and homelessness',
        'Long-term liver disease, a clotting disorder such as haemophilia, or a job with infection risk such as healthcare or sewage work'
      ),
      diagnosis: 'A doctor takes a medical history, examines you and arranges blood tests, including tests for viral hepatitis.',
      treatment: 'There is no specific treatment. Rest, plenty of fluids and healthy food are the main approach, and it usually clears within 3 to 6 months. Medicines can ease symptoms such as pain, nausea or itching; ask a pharmacist or doctor which painkillers are safe for you. Severe cases may need hospital care, and blood tests may be used to check how well the liver is working. Avoid alcohol and do not prepare food for other people while you are ill.',
      complications: 'A small number of people develop further liver problems. Rarely the liver fails, more often in adults over 50 or people who already have liver disease. The risk of more severe infection is higher in people with HIV, hepatitis B or hepatitis C.',
      prevention: L(
        'Vaccination is the best protection. Where it is not given routinely it is offered to people at higher risk, such as travellers to high-risk areas, close contacts, people with long-term liver disease, and some workers',
        'Wash hands before eating and after using the toilet',
        'When travelling, drink bottled water and avoid shellfish and uncooked produce',
        'Use condoms',
        'You are infectious for about a week after symptoms or jaundice begin, so limit contact with others, avoid sex without a condom, and do not share needles'
      ),
      when_to_seek_care: L(
        'See a doctor if you have symptoms and a reason to suspect hepatitis A, such as recent travel or contact with someone who has it',
        'Get urgent advice if you suspect hepatitis A and you are pregnant, over 60, or have a liver condition'
      ),
    },
    refs: [
      nhs('Hepatitis A', 'https://www.nhs.uk/conditions/hepatitis-a/'),
      mlp('Hepatitis A', 'https://medlineplus.gov/hepatitisa.html'),
    ],
    related: [['hepatitis-b', 'related'], ['gastroenteritis', 'commonly_discussed_together']],
  },
  {
    name: 'Hepatitis C', slug: 'hepatitis-c', category: 'infectious', featured: false,
    aliases: ['HCV'],
    short: 'A viral infection of the liver spread through infected blood. It can now be cured in most people.',
    sections: {
      overview: 'Hepatitis C is a viral infection spread through contact with infected blood. Many people have no symptoms, but left untreated it can seriously damage the liver. Treatment cures it for most people.',
      symptoms: 'Most people have no symptoms. Where they occur they may not start for weeks, months or years after infection.\n\n' + L(
        'Fever, tiredness, tummy pain, loss of appetite, nausea or vomiting',
        'Dark urine, pale stools, joint pain and yellowing of the skin and eyes (jaundice)',
        'If untreated for a long time: extreme tiredness, itchy skin, anxiety, depression, and problems with memory and concentration'
      ),
      causes: 'The virus spreads when blood from an infected person enters another person\'s bloodstream.\n\n' + L(
        'Sharing drug injecting equipment is the most common way, along with medical or dental treatment where infection control is poor',
        'Sharing razors or toothbrushes, unsterilised tattoo or piercing tools, needlestick injuries in healthcare, and unprotected sex where blood is present',
        'From mother to baby during pregnancy',
        'Blood transfusions given before routine screening began (before 1992 in the US, before 1996 in the UK); this is now very rare'
      ) + '\n\nIt is not spread by hugging, kissing, or sharing food or drink.',
      risk_factors: L(
        'Injecting drugs',
        'A blood transfusion or organ transplant before screening was introduced, or clotting factor treatment for haemophilia before 1987',
        'Kidney dialysis, blood exposure at work, tattoos or piercings with unsterile equipment',
        'Being born to a mother with hepatitis C, having HIV, having another sexually transmitted infection, or more than one sex partner'
      ),
      types: L(
        'Acute: a short-term infection with symptoms in the first 6 months; most acute infections become chronic',
        'Chronic: a long-lasting infection that can last a lifetime if untreated'
      ),
      diagnosis: 'A blood test shows whether you have the virus; results can take up to two weeks. Very recent infection may not show, so a negative result may need repeating after about 6 months. Some places offer a free home finger-prick test for adults. If infection is found, the liver may be checked with further blood tests, an ultrasound scan or sometimes a liver biopsy.',
      treatment: L(
        'Antiviral tablets taken daily for 8 to 12 weeks cure most people; finishing the whole course is important',
        'Care is usually led by a specialist. Side effects are uncommon, and some people feel tired, get headaches or feel sick',
        'Blood tests during and after treatment check that it has worked; if it has not, another medicine is tried',
        'Protecting the liver helps: keep a healthy weight, stop smoking, and avoid or cut down alcohol',
        'Cirrhosis needs a liver specialist, and a liver transplant may be needed for liver failure or liver cancer'
      ),
      complications: 'Untreated, hepatitis C can lead to cirrhosis (scarring of the liver), liver cancer, liver failure and death. These are unlikely unless the infection has lasted more than about 20 years, but they can come sooner with regular alcohol use or co-infection with hepatitis B or HIV.',
      prevention: L(
        'There is no vaccine',
        'Do not share drug injecting or snorting equipment, razors or toothbrushes',
        'Wear gloves when touching blood or open sores',
        'Use licensed providers who use sterile equipment for tattoos and piercings',
        'Use a condom every time you have sex'
      ),
      when_to_seek_care: L(
        'See a doctor if you have symptoms or think you may have been infected; testing matters because treatment can cure the infection and prevent liver damage',
        'If you had a blood transfusion in a period before screening was routine and have never been tested, ask to be tested'
      ),
    },
    refs: [
      nhs('Hepatitis C', 'https://www.nhs.uk/conditions/hepatitis-c/'),
      mlp('Hepatitis C', 'https://medlineplus.gov/hepatitisc.html'),
    ],
    related: [['hepatitis-b', 'related'], ['hepatitis-a', 'related'], ['fatty-liver-disease', 'same_body_system']],
  },
  {
    name: 'Chickenpox', slug: 'chickenpox', category: 'infectious', featured: false,
    aliases: ['varicella'],
    short: 'A very contagious viral infection, mostly in children, that causes an itchy spotty rash and usually clears by itself.',
    sections: {
      overview: 'Chickenpox is a very contagious infection caused by the varicella-zoster virus, mostly affecting children. It usually gets better by itself within about one to two weeks but can be serious for some people.',
      symptoms: L(
        'An itchy rash that goes through stages: spots, then fluid-filled blisters, then scabs, with new spots appearing while older ones change',
        'Spots can appear anywhere, including inside the mouth and around the genitals; the rash usually starts on the face, chest and back',
        'Fever, headache or aches, tiredness or feeling unwell, and loss of appetite'
      ),
      causes: 'Chickenpox is caused by the varicella-zoster virus and spreads very easily, by being in the same room as someone with it or by touching fluid from blisters. A person is contagious from about 2 days before the spots appear until all of them have scabbed over, usually about 5 days after they appeared. Spots typically appear 1 to 3 weeks after exposure. A person who has not had chickenpox can also catch it from someone with shingles.',
      risk_factors: 'Adults, babies, teenagers, pregnant women and people with weak immune systems tend to become sicker. Newborns, pregnant people and people with weakened immune systems are at particular risk if they are exposed.',
      treatment: L(
        'Most care is at home: drink plenty of fluids, use cooling creams, take paracetamol for pain or fever, and ask a pharmacist about antihistamines for itch',
        'Cool baths with gentle patting dry, loose clothing, and trimmed nails or socks on hands at night help with scratching',
        'Do not give aspirin to children (it is linked to a serious condition called Reye syndrome); avoid ibuprofen unless a doctor advises it',
        'Some people may be given an antiviral medicine to prevent complications, but it must be started within 24 hours of the spots appearing'
      ),
      complications: 'Scratching can cause scarring and skin infections, and children can become dehydrated. Serious problems can occur, and the virus can come back later in life as shingles. Shortness of breath is a warning sign.',
      prevention: L(
        'Vaccination prevents most cases or makes them milder; in some countries it is part of the childhood schedule and is offered to people who could spread the virus to someone with a weakened immune system',
        'Stay away from school, nursery or work until all the spots have scabbed (about 5 days)',
        'Keep away from newborns, pregnant people and people with weakened immune systems'
      ),
      when_to_seek_care: L(
        'See a doctor if you are not sure it is chickenpox, or if you are breastfeeding and have symptoms',
        'Get urgent medical advice if the skin around blisters becomes red, hot or painful, a child shows signs of dehydration, breathing is worse than usual, a newborn is affected, or you were exposed while pregnant or with a weakened immune system'
      ),
    },
    refs: [
      nhs('Chickenpox', 'https://www.nhs.uk/conditions/chickenpox/'),
      mlp('Chickenpox', 'https://medlineplus.gov/chickenpox.html'),
    ],
    related: [['measles', 'related']],
  },
  {
    name: 'Measles', slug: 'measles', category: 'infectious', featured: false,
    aliases: ['rubeola'],
    short: 'A very contagious viral infection that can cause serious problems in some people, preventable by vaccination.',
    sections: {
      overview: 'Measles is a very contagious viral infection that can cause serious problems in some people. There is no specific treatment, but the MMR vaccine prevents it. German measles (rubella) is a different illness.',
      symptoms: 'It starts with cold-like symptoms, followed by a rash a few days later.\n\n' + L(
        'High temperature, runny or blocked nose, sneezing, cough, and red, sore, watery eyes',
        'Small white spots inside the cheeks and on the back of the lips a few days later',
        'A blotchy rash, sometimes raised and usually not itchy, that starts on the face and behind the ears (or head) and spreads down the body; it can be harder to see on brown and black skin'
      ),
      causes: 'The measles virus spreads easily from person to person when an infected person breathes, coughs or sneezes. A person is infectious from about 4 days before the rash appears until 4 days after it appears.',
      risk_factors: 'Babies and people with weakened immune systems are at higher risk of serious problems, and measles in pregnancy can harm the baby. Close contact with someone who has measles puts at risk anyone who has not had measles or both vaccine doses.',
      diagnosis: 'Measles is unlikely if you have had both doses of the MMR or MMRV vaccine or have had measles before. Tests such as a nasal swab and blood tests can be used to confirm it.',
      treatment: L(
        'There is no specific treatment',
        'Rest and drink plenty of fluids',
        'Paracetamol or ibuprofen can ease fever or discomfort (check suitability for children)',
        'Gently clean crusts from the eyes with cotton wool and cooled boiled water',
        'Stay away from nursery, school or work for at least 4 days from when the rash first appears, and avoid close contact with babies and pregnant or immunocompromised people'
      ),
      complications: 'Serious problems can occur if the virus spreads to the lungs or brain. They include pneumonia, meningitis, blindness and seizures, and are more likely in babies and people with weakened immune systems. In pregnancy, measles can cause miscarriage, stillbirth, premature birth and low birthweight.',
      prevention: L(
        'MMR or MMRV vaccination; adults and older children who missed it can still be vaccinated',
        'Open windows and doors to ventilate, wash hands often, use tissues and bin them',
        'Do not share cutlery, cups, towels, clothes or bedding'
      ),
      when_to_seek_care: 'Call the clinic or doctor before going in if you think you or your child has measles. Get urgent advice if a baby under 1 has been in contact with someone who has it, a pregnant or immunocompromised or unvaccinated person has been in close contact, a fever does not come down, breathing is harder than usual, a baby is feeding poorly or passing less urine, or someone feels very unwell.\n\nCall ' + EMERGENCY + ' for a seizure, severe difficulty breathing, being unable to stay awake, sudden confusion, being limp or unresponsive, a rash that does not fade when a glass is pressed against it, or a stiff neck or discomfort with light.',
    },
    refs: [
      nhs('Measles', 'https://www.nhs.uk/conditions/measles/'),
      mlp('Measles', 'https://medlineplus.gov/measles.html'),
    ],
    related: [['chickenpox', 'related'], ['meningitis', 'commonly_discussed_together']],
  },
  {
    name: 'COVID-19', slug: 'covid-19', category: 'infectious', featured: false,
    aliases: ['coronavirus', 'SARS-CoV-2', 'long COVID'],
    short: 'An illness caused by the SARS-CoV-2 virus. It usually gets better on its own but can make some people seriously ill.',
    sections: {
      overview: 'COVID-19 is an illness caused by the SARS-CoV-2 virus. It usually gets better on its own, but can make some people seriously ill. Its symptoms overlap with colds and flu. Most people recover within weeks; symptoms lasting more than 12 weeks are called long COVID.',
      symptoms: L(
        'High temperature, or feeling hot, cold or shivery',
        'A continuous cough',
        'Loss of or change to the sense of smell or taste',
        'Shortness of breath, tiredness, muscle aches and a longer-than-usual headache',
        'Sore throat, blocked or runny nose, loss of appetite, diarrhoea, nausea or vomiting'
      ),
      causes: 'The virus spreads through close contact. Droplets and small particles are released when an infected person breathes, speaks, coughs or sneezes. People are most infectious in the first 5 days after infection.',
      risk_factors: 'People at the highest risk of becoming seriously ill include those with Down\'s syndrome, certain cancers or cancer treatment, sickle cell disease, some blood conditions, advanced kidney disease (including dialysis), severe liver disease, an organ transplant, some autoimmune or inflammatory conditions, HIV with a weakened immune system, other immune-system conditions, and certain brain, nervous system or lung conditions. This is a summary, not a full list.',
      diagnosis: 'Most people do not need a test. People at the highest risk are advised to take a rapid lateral flow test when symptoms start, because a positive result opens up treatment options and shapes isolation advice.',
      treatment: L(
        'Self-care: rest, drink fluids, use paracetamol or ibuprofen for fever and aches, and honey for cough (not for babies under 12 months); a pharmacist can advise on cough treatments',
        'Lying on your side rather than your back may help breathing',
        'People at the highest risk who test positive may be offered antiviral medicines; a doctor chooses which is suitable. Other treatments may be given in hospital'
      ),
      complications: 'Some people become seriously ill, and symptoms last longer in some people (long COVID). A related condition called multisystem inflammatory syndrome can affect children.',
      prevention: L(
        'COVID-19 vaccination is offered to people at increased risk in many places',
        'Wash hands regularly with soap and water or sanitiser and avoid touching your eyes, nose and mouth with unclean hands',
        'Stay at home when unwell or after a positive test, avoid higher-risk people, and wear a face covering when you cannot keep your distance'
      ),
      when_to_seek_care: 'Get urgent medical advice if symptoms worsen or do not improve, you are short of breath, you have a high temperature for 5 days or more or one that painkillers do not reduce, you have a positive test and are at the highest risk, you have dark yellow urine or much less urine than usual, or a young baby has a high temperature.\n\nCall ' + EMERGENCY + ' for sudden chest pain, being too breathless to speak in short sentences, sudden worsening of breathing, coughing up blood, collapse or fainting, or a first seizure. Do not drive yourself.',
    },
    refs: [
      nhs('COVID-19', 'https://www.nhs.uk/conditions/covid-19/'),
      mlp('COVID-19', 'https://medlineplus.gov/covid19coronavirusdisease2019.html'),
    ],
    related: [['influenza', 'related'], ['common-cold', 'related'], ['pneumonia', 'commonly_discussed_together']],
  },
  {
    name: 'HIV and AIDS', slug: 'hiv-and-aids', category: 'infectious', featured: false,
    aliases: ['HIV', 'AIDS', 'human immunodeficiency virus'],
    short: 'HIV is a virus that weakens the immune system. It cannot be cured, but treatment lets most people live long, healthy lives.',
    sections: {
      overview: 'HIV is a virus that weakens the immune system by destroying a type of white blood cell that fights infection. There is no cure, but treatment lets most people live long, healthy lives. AIDS is the late or advanced stage, a set of serious illnesses that can develop if HIV is not treated; not everyone with HIV develops AIDS.',
      symptoms: L(
        'Some people have a short flu-like illness 2 to 6 weeks after infection, with sore throat, fever, swollen glands, muscle aches, tiredness, night sweats or a skin rash',
        'Many people have no symptoms for years',
        'Untreated, HIV can progress to AIDS, with infections that happen more often or more severely because of the weakened immune system'
      ),
      causes: 'HIV spreads when infected body fluids (blood, semen, vaginal fluids, rectal mucus) enter the bloodstream. This happens mainly through sex without a condom, or by sharing injecting equipment. It can also pass from mother to baby during pregnancy, birth or breastfeeding. It is not spread by kissing, hugging, shaking hands, or sharing toilet seats, food, drinks or cutlery. A person on effective treatment with an undetectable viral load cannot pass HIV on.',
      risk_factors: L(
        'Sex without a condom, a partner with HIV, or having other sexually transmitted infections',
        'Sharing needles or injecting equipment',
        'Exposure to infected blood where blood is not screened',
        'Social factors such as stigma, income, education and where a person lives also affect risk'
      ),
      types: L(
        'Acute infection: a flu-like illness lasting weeks',
        'Chronic infection: often without symptoms',
        'AIDS: the late stage of untreated HIV'
      ),
      diagnosis: 'HIV is diagnosed with a saliva or blood test. Clinic results usually take a few days, while home kits give results in minutes; choose a kit that is intended for self-testing and approved in your country. After a recent possible exposure a negative result may need to be repeated weeks later. A positive home result needs confirming with a blood test at a clinic. Pregnant women are offered an HIV test.',
      treatment: 'Antiretroviral therapy (ART) controls the virus and reduces the chance of passing it on. People who start early and keep taking it usually live long, healthy lives. Care is provided through a specialist HIV clinic. Treatment starts with daily tablets, and the virus usually becomes undetectable in about 6 months; some people later switch to injections. Counselling is offered.',
      complications: 'Untreated HIV damages the immune system and can lead to serious infections such as tuberculosis and pneumonia, and to some cancers.',
      prevention: L(
        'Condoms are the most effective protection against HIV and other sexually transmitted infections; use water-based lubricant, as oil-based types can damage condoms',
        'Get tested, treat other sexually transmitted infections, and limit the number of partners',
        'Do not share needles, syringes or drug equipment',
        'Pre-exposure prophylaxis (PrEP) is medicine for people at high risk of HIV',
        'Post-exposure prophylaxis (PEP) is emergency medicine that must be started within 72 hours of a possible exposure'
      ),
      when_to_seek_care: L(
        'If you may have been exposed in the last 72 hours, go urgently to a sexual health clinic or emergency department and ask about emergency HIV medicine (PEP)',
        'If the exposure was longer ago, see a doctor or sexual health clinic for an HIV test',
        'If you are diagnosed, tell recent partners who may have been exposed'
      ),
    },
    refs: [
      nhs('HIV and AIDS', 'https://www.nhs.uk/conditions/hiv-and-aids/'),
      mlp('HIV/AIDS', 'https://medlineplus.gov/hivaids.html'),
    ],
    related: [['tuberculosis', 'commonly_discussed_together'], ['hepatitis-c', 'related']],
  },
  {
    name: 'Cholera', slug: 'cholera', category: 'infectious', featured: false,
    aliases: [],
    short: 'A bacterial infection that causes severe watery diarrhoea, caught from water or food contaminated with faeces.',
    sections: {
      overview: 'Cholera is a bacterial infection that causes severe diarrhoea. The bacterium is usually found in water or food contaminated by faeces. It is mostly found in parts of Africa and Asia where there is no clean water supply; the risk to travellers is described as very small.',
      symptoms: 'Many infections are mild or cause no symptoms. When symptoms occur they usually start 2 to 3 days after infection.\n\n' + L(
        'Lots of watery diarrhoea, the most common symptom',
        'Feeling or being sick, tummy pain and leg cramps',
        'Signs of dehydration, such as thirst and dark yellow, strong-smelling urine'
      ),
      causes: 'People catch cholera by drinking unclean water, eating food (especially shellfish) that has been in unclean water, or eating food handled by an infected person. It is not likely to spread directly from person to person. Outbreaks can follow disasters.',
      risk_factors: 'Travel to places with poor water and sewage treatment, especially remote places without medical care, and work as an aid or disaster relief worker in likely outbreak areas.',
      diagnosis: 'A stool sample or rectal swab is tested for the bacterium.',
      treatment: L(
        'The key treatment is replacing the fluid and salts that are lost: drink plenty of fluids, including oral rehydration solution (a powder mixed with water, usually available from pharmacies)',
        'Severe cases need fluids given through a vein, and some people are given antibiotics',
        'People who are very unwell need hospital treatment'
      ),
      complications: 'Fluid is lost quickly, which can cause dangerous dehydration and shock. Without treatment, death can occur within hours.',
      prevention: L(
        'Wash hands with soap and water often',
        'In affected areas, use only bottled, boiled or purified water for drinking, brushing teeth, washing dishes and making ice',
        'Eat food that is fully cooked and served hot; avoid raw or unwashed fruit and vegetables, shellfish and seafood',
        'A vaccine taken as a drink exists. It is usually recommended only for travellers to areas where cholera is common who will visit remote places without medical care, and for aid workers'
      ),
      when_to_seek_care: 'Get medical help right away if you think you might have cholera. This is especially important if you have been in an area with cholera and have severe watery diarrhoea and vomiting or signs of dehydration. Tell the doctor about your recent travel. If you are travelling, ask a doctor about the vaccine beforehand.',
    },
    refs: [
      nhs('Cholera', 'https://www.nhs.uk/conditions/cholera/'),
      mlp('Cholera', 'https://medlineplus.gov/cholera.html'),
    ],
    related: [['typhoid-fever', 'related'], ['gastroenteritis', 'related']],
  },
  {
    name: 'Gastroenteritis (diarrhoea and vomiting)', slug: 'gastroenteritis', category: 'digestive', featured: false,
    aliases: ['stomach flu', 'stomach bug', 'diarrhoea and vomiting', 'food poisoning'],
    short: 'Inflammation of the stomach and intestines, causing diarrhoea and vomiting. It usually settles at home within days.',
    sections: {
      overview: 'Gastroenteritis is inflammation of the lining of the stomach and intestines. It is often called "stomach flu", although flu viruses do not cause it. It is common in adults, children and babies, is usually not serious in healthy people, and usually stops within a few days.',
      symptoms: L(
        'Diarrhoea, which usually stops within 5 to 7 days',
        'Vomiting, which usually stops within 1 or 2 days',
        'Tummy pain or cramps, nausea and sometimes fever'
      ),
      causes: L(
        'Viruses are the most common cause, including norovirus and rotavirus; bacteria and parasites can also cause it',
        'Food poisoning, and reactions to medicines or foods',
        'Diarrhoea can also come from food intolerance, irritable bowel syndrome, coeliac disease, inflammatory bowel disease and other conditions; vomiting can come from pregnancy, migraine, motion sickness and some infections',
        'It can spread from person to person by touching contaminated surfaces and then the eyes, mouth or nose'
      ),
      risk_factors: 'Pregnant women, older adults, babies (especially premature ones), and people with weakened immune systems or other serious conditions are more likely to become dehydrated or seriously ill.',
      diagnosis: 'A doctor examines you, asks about symptoms and sometimes arranges stool tests.',
      treatment: L(
        'Most people recover at home with rest and fluids. Drink lots of fluids (small sips if you feel sick), eat when you are able, and avoid fatty or spicy food',
        'Oral rehydration powder mixed with water is recommended by pharmacists, especially if there are signs of dehydration; avoid fruit juice and fizzy drinks',
        'Paracetamol can ease discomfort. Medicine to stop diarrhoea should not be given to children under 12, and aspirin should not be given to children under 16',
        'Keep breastfeeding or bottle feeding babies, offering small frequent feeds if they are being sick; do not weaken baby formula',
        'Antibiotics or antiparasitic medicines are used only for some bacterial or parasitic causes'
      ),
      complications: 'The main risk is dehydration, which is more likely in older people, babies, and people with weakened immune systems or other conditions.',
      prevention: L(
        'Wash hands with soap and water often',
        'Wash soiled clothes and bedding separately on a hot wash, and clean toilets and surfaces daily',
        'Avoid preparing food for others and do not share towels or cutlery while ill',
        'Do not use a swimming pool until at least 48 hours after symptoms stop',
        'Rotavirus vaccines are available for infants'
      ),
      when_to_seek_care: 'Get urgent medical advice for a baby under 12 months, a child who stops feeding, signs of dehydration that continue despite rehydration drinks, being unable to keep fluids down, blood in diarrhoea or bleeding from the bottom, diarrhoea lasting more than 7 days or vomiting lasting more than 2 days, or six or more loose stools a day. Signs of dehydration include dark smelly urine, passing less urine, no tears when crying, and fewer wet nappies.\n\nCall ' + EMERGENCY + ' for vomiting blood or coffee-ground-looking vomit, green vomit, possible poisoning, a stiff neck with light sensitivity, a sudden severe headache or tummy ache, blue, grey or blotchy skin or lips, severe breathing difficulty, or confusion. Do not drive yourself.',
    },
    refs: [
      nhs('Diarrhoea and vomiting', 'https://www.nhs.uk/conditions/diarrhoea-and-vomiting/'),
      mlp('Gastroenteritis', 'https://medlineplus.gov/gastroenteritis.html'),
    ],
    related: [['cholera', 'related'], ['typhoid-fever', 'related'], ['irritable-bowel-syndrome', 'commonly_discussed_together']],
  },
  {
    name: 'Meningitis', slug: 'meningitis', category: 'infectious', featured: true,
    aliases: [],
    short: 'An infection of the protective layers around the brain and spinal cord. It can be life-threatening and needs urgent care.',
    sections: {
      overview: 'Meningitis is an infection of the protective layers covering the brain and spinal cord. It can be very serious or life-threatening if it is not treated quickly. Early symptoms can resemble flu, a stomach bug or a hangover.',
      symptoms: L(
        'Sudden high fever, severe headache that gets worse, stiff neck, nausea or vomiting',
        'Cold hands and feet, joint and muscle pain, eye pain in bright light',
        'Confusion, marked sleepiness or difficulty waking, and seizures',
        'A rash that does not fade when a glass is pressed against it (harder to see on brown or black skin)',
        'In children under 5: refusing feeds, a high-pitched cry, being floppy, or a bulging soft spot on the head'
      ),
      causes: 'Meningitis is caused by many viruses and bacteria. They spread through close contact, such as saliva (kissing, sharing drinks) or prolonged close living. It is often spread by carriers who are not themselves ill. Bacterial meningitis often begins as a cold-like infection.',
      risk_factors: 'Babies and young children, teenagers and young adults, older people, and people with weakened immune systems (for example with HIV or during chemotherapy). A person can have it more than once.',
      types: L(
        'Viral meningitis: the most common type, usually milder',
        'Bacterial meningitis: rare but can be deadly; pneumococcal and meningococcal infections are the most common bacterial causes'
      ),
      diagnosis: 'Hospital tests are needed to find the cause. They include blood tests, imaging, and a spinal tap, in which fluid around the spinal cord is tested.',
      treatment: L(
        'Viral meningitis often clears in about 7 to 10 days and can be managed at home with rest, painkillers and anti-sickness medicine; antivirals may help some types',
        'Bacterial meningitis needs hospital treatment, usually for at least a week, with antibiotics and fluids given through a vein and oxygen by face mask'
      ),
      complications: 'Viral meningitis usually causes no long-term problems. Bacterial meningitis can cause hearing or vision loss, seizures, movement and coordination problems, memory and concentration problems, stroke and brain damage, and can be fatal.',
      prevention: 'Vaccines protect against the main bacterial causes, including meningococcal and pneumococcal infection, and many countries include them in the childhood schedule. Ask a doctor which vaccines are recommended for you or your child.',
      when_to_seek_care: 'Meningitis is an emergency. Call ' + EMERGENCY + ' or go to the nearest hospital straight away if you or someone else has a very high or very low temperature, a very painful headache, confusion or slurred speech, a stiff neck with dislike of bright light, a rash that does not fade under a glass, or a first-ever seizure.\n\nIn a young child, get help for a high temperature (in the very young, even a moderate one), a cold body, a weak or continuous high-pitched cry, a rash that does not fade, not responding normally, not feeding, or being floppy or hard to wake. Do not wait for every symptom to appear, and do not drive yourself.',
    },
    refs: [
      nhs('Meningitis', 'https://www.nhs.uk/conditions/meningitis/'),
      mlp('Meningitis', 'https://medlineplus.gov/meningitis.html'),
    ],
    related: [['measles', 'commonly_discussed_together'], ['stroke', 'commonly_discussed_together']],
  },
  {
    name: 'Scabies', slug: 'scabies', category: 'skin', featured: false,
    aliases: [],
    short: 'An intensely itchy skin condition caused by a microscopic mite, spread by close skin contact.',
    sections: {
      overview: 'Scabies is an itchy rash caused by a microscopic mite. It spreads through close skin contact, anyone can get it, and it should be treated quickly to stop it spreading.',
      symptoms: L(
        'Intense itching, especially at night',
        'Raised red spots or a rash, commonly between the fingers, around the wrists, under the arms, and around the waist, groin and buttocks; it usually spares the head and neck, although older people and young children can get it there and on the palms and soles',
        'Dark spots can appear on brown or black skin, and scratching can cause sores'
      ) + '\n\nThe rash can take up to 8 weeks to appear after infection. Itching may last a few weeks after the mites are killed.',
      causes: 'Scabies spreads through close skin contact, including sexual contact. Sharing clothes, towels and bedding can sometimes spread it, especially crusted scabies. It cannot be caught from pets; they get a different mite infection called mange.',
      risk_factors: 'Living or working closely together, such as in nurseries, student halls, nursing homes, hospitals and child-care centres. A weakened immune system raises the risk of the crusted form.',
      types: L(
        'Standard scabies',
        'Crusted scabies: a rare, very contagious form in people with weakened immune systems, with a crusted, flaky rash often on the elbows, knees, hands and feet'
      ),
      diagnosis: 'A health professional examines the rash and looks for burrows in the skin.',
      treatment: L(
        'A pharmacist can recommend a cream or lotion applied over the whole body, including the scalp and face but not around the eyes, repeated a week later; tell the pharmacist if you are pregnant or breastfeeding',
        'Everyone in the household should be treated at the same time, even without symptoms, as should anyone with sexual contact in the past 8 weeks',
        'Children under 2 need to see a doctor rather than a pharmacist'
      ),
      complications: 'Scratching can cause skin infections such as impetigo, and scabies can make eczema or psoriasis worse.',
      prevention: L(
        'On the first day of treatment wash bedding, clothing and towels at a high temperature and dry them hot',
        'Seal items that cannot be washed in a bag for at least 3 days',
        'Avoid sex and close physical contact until the full course of treatment is complete',
        'Do not share bedding, clothing or towels'
      ),
      when_to_seek_care: L(
        'See a doctor for a child under 2 with symptoms, a suspected skin infection or another skin condition such as eczema, a crusted flaky rash on the elbows, knees, hands or feet, or itching that continues 2 to 4 weeks after treatment',
        'Adults and children 5 and over can return to work or school once treatment has started; avoid close contact for 24 hours'
      ),
    },
    refs: [
      nhs('Scabies', 'https://www.nhs.uk/conditions/scabies/'),
      mlp('Scabies', 'https://medlineplus.gov/scabies.html'),
    ],
    related: [['eczema', 'commonly_discussed_together'], ['psoriasis', 'commonly_discussed_together']],
  },
  {
    name: 'Sinusitis', slug: 'sinusitis', category: 'ent', featured: false,
    aliases: ['sinus infection'],
    short: 'Swelling of the sinuses, usually from infection, causing a blocked nose and facial pain. It usually clears within about 4 weeks.',
    sections: {
      overview: 'Sinusitis is swelling of the sinuses, the hollow air spaces in the bones around the nose that make mucus draining into the nose. When the lining swells it can block the sinuses and cause pain. It is common and usually clears within about 4 weeks; medicines help if it lasts longer.',
      symptoms: L(
        'Pain, swelling or tenderness around the cheeks, eyes or forehead',
        'A blocked or runny nose, reduced sense of smell, green or yellow nasal mucus, and postnasal drip',
        'High temperature, fatigue and cough',
        'Headache, toothache, bad breath, ear pressure and nasal-sounding speech',
        'Young children may be irritable, feed poorly and breathe through the mouth'
      ),
      causes: 'It is usually caused by a virus, often after a cold or flu. A cold can also become a bacterial infection. Allergies, nasal problems and certain diseases can cause acute and chronic sinusitis.',
      types: L(
        'Acute: up to 4 weeks',
        'Subacute: 4 to 12 weeks',
        'Chronic: more than 12 weeks',
        'Recurrent: several attacks within a year'
      ),
      diagnosis: 'A clinician usually diagnoses it from symptoms and an examination of the nose and face. Imaging such as a sinus CT scan may be needed.',
      treatment: L(
        'Self-care: rest, drink fluids, take paracetamol or ibuprofen (no aspirin under 16), avoid allergy triggers and smoking, and rinse the nose with salt water',
        'Heat packs, saline nasal sprays and humidifiers may help',
        'Steroid nasal sprays or drops may be prescribed, sometimes for a few months, and antihistamines if allergy is the cause',
        'Antibiotics are rarely needed because the infection is usually viral',
        'If symptoms last more than 3 months, keep coming back, or affect only one side of the face, a referral to an ear, nose and throat specialist may follow, and surgery may be advised for some people'
      ),
      prevention: 'Avoiding allergy triggers and not smoking may help.',
      when_to_seek_care: L(
        'A pharmacist can help with suspected sinusitis in adults and children aged 12 or over',
        'See a doctor if there is no improvement after a week of treatment or 3 weeks of self-care, it keeps coming back, or the person is a child aged 11 or under',
        'Get urgent advice if you feel very unwell, painkillers are not helping or symptoms are worsening, or you have a weakened immune system, for example during chemotherapy'
      ),
    },
    refs: [
      nhs('Sinusitis', 'https://www.nhs.uk/conditions/sinusitis-sinus-infection/'),
      mlp('Sinusitis', 'https://medlineplus.gov/sinusitis.html'),
    ],
    related: [['common-cold', 'related'], ['ear-infection', 'same_body_system']],
  },
  {
    name: 'Ear infection', slug: 'ear-infection', category: 'ent', featured: false,
    aliases: ['otitis media', 'middle ear infection', 'earache'],
    short: 'A very common infection of the ear, especially in children. Most middle ear infections clear on their own within a few days.',
    sections: {
      overview: 'Ear infections are very common, especially in children. In a middle ear infection, the tubes inside the ear become clogged with fluid and mucus, which can affect hearing. Most clear on their own within about 3 days, sometimes up to a week. Three in four children have at least one by age 3.',
      symptoms: L(
        'Ear pain, high temperature and difficulty hearing',
        'Discharge from the ear, and a feeling of fullness or pressure',
        'Itching or irritation in or around the ear, and scaly skin around the ear',
        'In babies and young children: rubbing or pulling at the ear, crying more than usual, not reacting to some sounds, irritability, eating less, trouble sleeping, and loss of balance'
      ),
      causes: 'Middle ear infections are usually caused by viruses such as colds and flu. Outer ear infections come from irritation of the ear canal (eczema, water, earplugs) or from fungal or bacterial infection. Inner ear infections are viral or bacterial.',
      types: L(
        'Middle ear (otitis media): affects the tube joining the middle ear to the back of the nose; mostly children',
        'Outer ear (otitis externa): affects the ear canal; children and adults',
        'Inner ear: affects the balance system and can lead to labyrinthitis'
      ),
      diagnosis: 'A clinician looks into the ear with an otoscope, a small instrument with a light and magnifier. Some blow a puff of air into the ear to check for blockage.',
      treatment: L(
        'Painkillers such as paracetamol or ibuprofen (no aspirin under 16) help; wipe away discharge with cotton wool',
        'Avoid cotton buds, keep water and shampoo out of the ear, and avoid swimming while infected',
        'Decongestants and antihistamines are not recommended, as there is no evidence they help',
        'Antibiotic tablets or eardrops, antifungal or steroid eardrops, or painkilling eardrops may be prescribed; severe infections and infections in young babies may need antibiotics',
        'Children with frequent infections may need small ear tubes placed by surgery to relieve pressure'
      ),
      complications: 'Fluid behind the eardrum can temporarily affect hearing. An inner ear infection can lead to labyrinthitis, and related conditions include a ruptured (perforated) eardrum.',
      prevention: L(
        'Keep children\'s vaccinations up to date and avoid smoky environments',
        'Avoid giving a dummy after 6 months of age',
        'Do not put cotton buds or fingers in the ears',
        'Use earplugs or a swimming hat and keep water out of the ears when bathing',
        'Treat conditions such as eczema or a hearing-aid allergy. Infections caused by colds and flu cannot always be prevented'
      ),
      when_to_seek_care: L(
        'A pharmacist can help with a suspected ear infection in a child aged 1 to 17',
        'See a doctor for a child under 12 months, earache that is not better after 3 days, or repeated ear infections',
        'Get urgent advice if you feel generally unwell, have a very high temperature, swelling around the ear, a change in hearing, nausea, vomiting or dizziness, or you have diabetes, a long-term heart, lung, kidney or nerve condition, or a weakened immune system'
      ),
    },
    refs: [
      nhs('Ear infections', 'https://www.nhs.uk/conditions/ear-infections/'),
      mlp('Ear infections', 'https://medlineplus.gov/earinfections.html'),
    ],
    related: [['sinusitis', 'same_body_system'], ['common-cold', 'related']],
  },
  {
    name: 'Irritable bowel syndrome (IBS)', slug: 'irritable-bowel-syndrome', category: 'digestive', featured: false,
    aliases: ['IBS'],
    short: 'A common, usually lifelong digestive condition that causes cramps, bloating, diarrhoea and constipation that come and go.',
    sections: {
      overview: 'Irritable bowel syndrome (IBS) is a common digestive condition, usually lifelong, that causes stomach cramps, bloating, diarrhoea and constipation. Symptoms come and go. It affects the large intestine but does not harm the intestines.',
      symptoms: L(
        'Stomach pain or cramps, usually worse after eating and better after a bowel movement',
        'Bloating, diarrhoea and constipation; some people alternate between the two',
        'Wind, mucus in stool, tiredness, nausea, backache, urgency or frequency in passing urine, and pelvic pain'
      ) + '\n\nFlare-ups can be triggered by alcohol, caffeine, spicy or fatty food, stress and anxiety, or regular antibiotic use, or they can happen for no obvious reason.',
      causes: 'The exact cause is unknown. Links have been suggested to food moving through the gut too quickly or too slowly, gastroenteritis, an over-sensitive gut, stress and family history.',
      risk_factors: 'IBS affects about twice as many women as men and is most often found in people younger than 45. A family history of IBS is also named.',
      diagnosis: 'There is no specific test. A doctor asks about your symptoms, how often and when they occur and how long they have lasted, and may feel your tummy. Blood tests (for example for coeliac disease) and stool tests (for infection and inflammatory bowel disease) may be arranged to rule out other causes. Further hospital tests are usually needed only if the doctor is unsure.',
      treatment: 'No single diet or medicine works for everyone.\n\n' + L(
        'Eat a balanced diet, keep a food and symptom diary, drink enough fluid, exercise and try to relax',
        'Avoid skipping meals, eating fast, and large amounts of fatty, spicy or processed food, alcohol, fizzy drinks or caffeine',
        'A pharmacist can suggest options such as peppermint oil, anti-spasm medicine, medicine for diarrhoea, or laxatives for constipation; probiotics may also be tried',
        'A doctor may refer you to a dietitian, for example for a low FODMAP diet',
        'If symptoms continue, a doctor may prescribe an antidepressant to ease symptoms, which can take weeks to work; talking therapies such as CBT can help when stress or anxiety is a trigger'
      ),
      complications: 'Continuing diarrhoea can lead to dehydration.',
      when_to_seek_care: L(
        'See a doctor if you think you have IBS and symptoms have lasted over 4 weeks',
        'Ask for an urgent appointment if you have unexplained weight loss, rectal bleeding or bloody diarrhoea, a hard lump or swelling in your tummy, or shortness of breath, palpitations and unusually pale skin'
      ),
    },
    refs: [
      nhs('Irritable bowel syndrome (IBS)', 'https://www.nhs.uk/conditions/irritable-bowel-syndrome-ibs/'),
      mlp('Irritable bowel syndrome', 'https://medlineplus.gov/irritablebowelsyndrome.html'),
    ],
    related: [['coeliac-disease', 'commonly_discussed_together'], ['gastroenteritis', 'commonly_discussed_together'], ['gerd', 'same_body_system']],
  },
  {
    name: 'Appendicitis', slug: 'appendicitis', category: 'digestive', featured: false,
    aliases: [],
    short: 'Swelling and infection of the appendix, a medical emergency that is usually treated by surgery.',
    sections: {
      overview: 'Appendicitis is swelling and infection of the appendix, a small tube-like organ attached to the first part of the large intestine in the lower right abdomen. It is a medical emergency and usually needs urgent hospital treatment, almost always by removing the appendix.',
      symptoms: L(
        'Pain that usually starts around the belly button and moves to the lower right abdomen within hours, often getting worse and worse with movement, coughing or pressure',
        'Nausea or vomiting, loss of appetite and fever',
        'Constipation or diarrhoea, swelling and being unable to pass wind',
        'Needing to pass urine more than usual, and sudden confusion in older people'
      ) + '\n\nThe pain can be atypical, more often in pregnancy, young children and older people. If the appendix bursts, pain may briefly ease and then become severe across the abdomen.',
      causes: 'The appendix becomes infected and swollen, often because something blocks it, such as undigested food or hard stool. A blockage raises pressure, reduces blood flow and causes inflammation.',
      risk_factors: 'Appendicitis can happen at any age. It is most common in children over 10 and young adults (about ages 10 to 30) and rare in babies under 12 months.',
      diagnosis: 'A doctor examines the abdomen. Blood tests, urine tests, a pregnancy test where relevant, and an ultrasound or CT scan are used. No single test always confirms it, so doctors may observe for a few hours, or go straight to surgery if appendicitis is very likely or the appendix may have burst.',
      treatment: 'The usual treatment is surgery to remove the appendix (appendicectomy), done as soon as possible under general anaesthetic, by keyhole surgery or sometimes open surgery. Antibiotics alone may be an option if the infection has not spread and surgery is high risk. If a mass forms around the appendix, antibiotics are usually given first, with surgery later if symptoms persist.',
      complications: 'A burst appendix can cause peritonitis (infection of the lining of the abdomen), sepsis, an abscess and a bowel blockage. Surgical complications are rare and can include wound infection, bleeding, adhesions and abscess.',
      when_to_seek_care: 'Get urgent medical advice for abdominal pain that keeps getting worse, does not go away, or moves to the lower right abdomen.\n\nCall ' + EMERGENCY + ' or go to hospital for severe abdominal pain, or for confusion, blotchy or pale skin, or difficulty breathing, which could be signs of sepsis. Do not drive yourself. After surgery, call for worsening wound redness or soreness, bleeding or pus, or a high temperature.',
    },
    refs: [
      nhs('Appendicitis', 'https://www.nhs.uk/conditions/appendicitis/'),
      mlp('Appendicitis', 'https://medlineplus.gov/appendicitis.html'),
    ],
    related: [['gallstones', 'same_body_system'], ['gastroenteritis', 'commonly_discussed_together']],
  },
  {
    name: 'Gallstones', slug: 'gallstones', category: 'digestive', featured: false,
    aliases: ['gallbladder stones', 'biliary colic'],
    short: 'Hard stones that form in the gallbladder. Many people have no symptoms; others have attacks of tummy pain.',
    sections: {
      overview: 'Gallstones are stones that form in the gallbladder, a small organ under the liver that stores bile, a digestive fluid. They form when substances in bile harden, and can also sit in the bile ducts. Most people with gallstones have no symptoms.',
      symptoms: 'When a stone blocks a bile duct it can cause tummy pain (biliary colic).\n\n' + L(
        'Pain that is severe and constant, lasts from over 30 minutes to several hours, and sits in the middle of the abdomen or under the right ribs; it can spread to the back or under the right arm',
        'Attacks usually happen after eating',
        'Nausea or vomiting'
      ),
      risk_factors: L(
        'Being over 40 and being female',
        'Living with obesity',
        'A diet high in fat and low in fibre, and rapid weight loss, for example after weight-loss surgery',
        'Conditions such as diabetes or Crohn\'s disease',
        'Being Native American or Mexican American is also listed by one source'
      ),
      diagnosis: 'Gallstones are often found by chance on a scan or X-ray done for another reason. For symptoms, doctors use an ultrasound scan and blood tests. Other tests such as a HIDA scan may be used.',
      treatment: L(
        'No treatment is needed if there are no symptoms, though follow-up may be needed',
        'Treatment is advised for symptoms, complications or stones in the common bile duct',
        'The main treatment is removing the gallbladder (cholecystectomy); people can live without a gallbladder because bile reaches the small intestine by other routes',
        'Stones in the common bile duct may be cleared with ERCP, a procedure using an endoscope passed through the mouth',
        'While waiting for surgery: pain relief, avoiding trigger foods, and a low-fat diet'
      ),
      complications: 'Rarely, a blockage can cause inflammation of the gallbladder (cholecystitis) or of the pancreas (pancreatitis), and jaundice (yellowing of the skin and eyes, itching, dark urine and pale stools).',
      when_to_seek_care: 'See a doctor for tummy pain that lasts longer than 30 minutes.\n\nCall ' + EMERGENCY + ' or go to hospital for sudden severe tummy pain, pain spreading from the tummy to the back with vomiting, a very high temperature or feeling hot, cold or shivery, or yellow skin or eyes. Do not drive yourself.',
    },
    refs: [
      nhs('Gallstones', 'https://www.nhs.uk/conditions/gallstones/'),
      mlp('Gallstones', 'https://medlineplus.gov/gallstones.html'),
    ],
    related: [['appendicitis', 'same_body_system'], ['obesity', 'shared_risk_factors'], ['fatty-liver-disease', 'same_body_system']],
  },
  {
    name: 'Fatty liver disease', slug: 'fatty-liver-disease', category: 'digestive', featured: false,
    aliases: ['NAFLD', 'MASLD', 'steatotic liver disease'],
    short: 'A build-up of excess fat in the liver, now the most common chronic liver disease. It often has no symptoms.',
    sections: {
      overview: 'Fatty liver disease means too much fat builds up in the liver. Some fat in liver cells is normal. The form not caused by heavy alcohol use is called MASLD (metabolic dysfunction-associated steatotic liver disease), formerly called NAFLD. It is described as the most common chronic liver disease, driven by rising obesity, type 2 diabetes and high cholesterol. This article is based on MedlinePlus.',
      symptoms: 'Usually few or none. Some people have tiredness or discomfort in the upper right abdomen.',
      causes: 'The cause of MASLD is unknown.',
      risk_factors: L(
        'Type 2 diabetes or prediabetes, and obesity',
        'Middle age or older, although children can get it too',
        'High cholesterol or triglycerides, high blood pressure, and metabolic syndrome',
        'Certain medicines (such as corticosteroids and some cancer medicines), rapid weight loss, and certain infections such as hepatitis C'
      ),
      types: L(
        'Simple fatty liver: fat with little or no inflammation or damage, usually without complications',
        'MASH (formerly NASH): inflammation and liver damage, which can lead to scarring (fibrosis), cirrhosis or liver cancer',
        'Alcohol-associated liver disease is a separate type'
      ),
      diagnosis: 'It is often suspected after abnormal liver tests. A doctor reviews your history (including alcohol use and medicines), examines you, and arranges blood tests and imaging to look for fat and scarring. A liver biopsy is sometimes used to confirm the diagnosis and check for damage.',
      treatment: L(
        'For MASLD, weight loss is usually the first step',
        'A provider may review medicines that could be a cause; do not stop any medicine without advice',
        'No medicines are currently approved specifically for MASLD',
        'Eat a healthy diet with more fruit, vegetables and whole grains and less salt and sugar, and exercise regularly',
        'Ask about vaccinations (hepatitis A and B, flu, pneumococcal), and check with a provider before taking supplements or herbal remedies, as some can harm the liver',
        'For alcohol-associated liver disease, the key step is stopping alcohol, with counselling, recovery programmes or medicines that help with cravings'
      ),
      complications: 'MASH can lead to scarring, cirrhosis and liver cancer, and cirrhosis can progress to liver failure, which may need a transplant.',
      prevention: 'A healthy diet, exercise and weight management help the liver. People with chronic liver disease should be vaccinated as advised.',
      when_to_seek_care: 'Because symptoms are often absent, testing is often triggered by abnormal liver tests. Talk to a doctor if you have risk factors such as diabetes or obesity, or any questions about your liver health.',
    },
    refs: [
      mlp('Steatotic liver disease (fatty liver disease)', 'https://medlineplus.gov/fattyliverdisease.html'),
    ],
    related: [['obesity', 'shared_risk_factors'], ['type-2-diabetes', 'shared_risk_factors'], ['hepatitis-c', 'same_body_system']],
  },
  {
    name: 'Coeliac disease', slug: 'coeliac-disease', category: 'digestive', featured: false,
    aliases: ['celiac disease', 'gluten intolerance'],
    short: 'A lifelong immune condition in which eating gluten damages the lining of the small intestine.',
    sections: {
      overview: 'Coeliac disease is a long-term immune condition in which eating gluten, a protein found in wheat, barley and rye, damages the lining of the small intestine, so nutrients are not absorbed properly. It is both a digestive and an immune disorder. Wheat allergy and gluten sensitivity are separate conditions.',
      symptoms: L(
        'Bloating, diarrhoea (possibly foul-smelling), stomach pain, constipation, wind, nausea or indigestion',
        'Tiredness, unintended weight loss, and an itchy blistering rash (dermatitis herpetiformis)',
        'Nerve damage, balance and speech problems, depression or anxiety, bone or joint pain, mouth sores, and infertility',
        'In children: poor growth, poor weight gain, irritability and delayed puberty'
      ) + '\n\nSymptoms may come and go, and some people have none.',
      causes: 'It is an autoimmune condition. The exact trigger is unclear, but genes and environment are thought to play a part, and it occurs only in people with certain genes who eat gluten. Oats are gluten-free but may be contaminated with wheat, barley or rye in processing, and a few people react to pure oats.',
      risk_factors: 'Having type 1 diabetes, autoimmune thyroid disease, Down\'s syndrome, Turner syndrome or Williams syndrome, or a close relative (parent, sibling or child) with coeliac disease. It is reported more often in women and can start at any age.',
      diagnosis: 'Doctors take a history and examine you, then mainly use blood tests and a small biopsy of the small intestine taken during an upper endoscopy. Routine screening of everyone is not done; testing is usually for people with symptoms or higher risk, and close relatives are advised to be tested.',
      treatment: 'There is no cure. The treatment is a lifelong gluten-free diet, which controls symptoms, prevents complications and in most cases heals the intestine. A dietitian may help. Avoid hidden gluten in some supplements, cosmetics and toothpaste by checking labels or manufacturers, and keep the diet balanced.',
      complications: 'These are mainly in people who keep eating gluten or are undiagnosed: osteoporosis and bone loss, iron-deficiency anaemia, vitamin B12 or folate deficiency, malnutrition, nervous system problems, and reproductive problems such as missed periods and miscarriage. Less commonly, bowel cancer.',
      prevention: 'There is no way to prevent the condition itself. Following a gluten-free diet prevents its complications.',
      when_to_seek_care: 'See a doctor about symptoms, or if a close relative has coeliac disease. Neither source lists urgent warning signs.',
    },
    refs: [
      nhs('Coeliac disease', 'https://www.nhs.uk/conditions/coeliac-disease/'),
      mlp('Celiac disease', 'https://medlineplus.gov/celiacdisease.html'),
    ],
    related: [['irritable-bowel-syndrome', 'commonly_discussed_together'], ['anaemia', 'commonly_discussed_together'], ['osteoporosis', 'commonly_discussed_together']],
  },
  {
    name: 'Piles (haemorrhoids)', slug: 'piles', category: 'digestive', featured: false,
    aliases: ['haemorrhoids', 'hemorrhoids'],
    short: 'Swollen veins in and around the anus that cause bleeding, itching or lumps and often settle within days.',
    sections: {
      overview: 'Piles (haemorrhoids) are swollen, inflamed veins around the anus or lower rectum. They cause lumps inside and around the anus and often settle within a few days.',
      symptoms: L(
        'Bright red blood on toilet paper, in the stool or in the bowl, after a bowel movement',
        'Itching around the anus, mucus on underwear or paper, and a feeling of needing to go again',
        'Lumps and pain around the anus; external piles can be hard, tender and painful when sitting',
        'A pile that has come through the opening (prolapse), which can be painful'
      ),
      causes: 'The cause is not always clear. Extra pressure on the veins around the anus may come from straining, sitting for long periods on the toilet, long-term constipation or diarrhoea, a low-fibre diet, weakened supporting tissue (with ageing or pregnancy), and frequent heavy lifting.',
      risk_factors: 'Constipation, pushing hard, heavy lifting, pregnancy, older age and being overweight.',
      types: L(
        'External: under the skin around the anus',
        'Internal: in the lining of the anus and lower rectum; often painless apart from bleeding'
      ),
      diagnosis: 'A doctor takes a history and examines the area (external piles are often visible), may do a gentle internal examination, and sometimes uses a small viewing scope. They check that symptoms are not caused by something else.',
      treatment: L(
        'Eat high-fibre food, drink plenty of fluids, use stool softeners or fibre supplements if advised, and avoid straining and long spells on the toilet',
        'Warm baths, cold packs wrapped in a towel, and creams or suppositories from a pharmacist can ease symptoms',
        'Avoid painkillers containing codeine, which cause constipation',
        'Clinic procedures such as rubber band ligation, sclerotherapy or infrared coagulation cut off the blood supply to a pile',
        'Surgery (for example haemorrhoidectomy) is for severe cases. Treatment does not always stop piles coming back'
      ),
      prevention: 'Eat fibre-rich food, drink enough fluid, keep stools soft, avoid straining and long toilet sessions, cut down on alcohol and caffeine if they cause constipation, and keep the area clean and dry.',
      when_to_seek_care: 'See a doctor for any rectal bleeding, if symptoms last more than a week despite home care, if piles keep coming back, or if you notice any unusual change around the anus, because bleeding can also come from other conditions such as Crohn\'s disease, ulcerative colitis or bowel cancer.\n\nGet urgent advice for painless bleeding, pus leaking from piles, a very high temperature or feeling unwell. Call ' + EMERGENCY + ' or go to hospital for bleeding that will not stop, heavy bleeding or large clots, or severe pain.',
    },
    refs: [
      nhs('Piles (haemorrhoids)', 'https://www.nhs.uk/conditions/piles-haemorrhoids/'),
      mlp('Hemorrhoids', 'https://medlineplus.gov/hemorrhoids.html'),
    ],
    related: [['irritable-bowel-syndrome', 'same_body_system'], ['obesity', 'shared_risk_factors']],
  },
  {
    name: 'Osteoporosis', slug: 'osteoporosis', category: 'musculoskeletal', featured: false,
    aliases: ['weak bones', 'brittle bones'],
    short: 'A long-term condition in which bones become weak and likely to fracture, often with no symptoms until a bone breaks.',
    sections: {
      overview: 'Osteoporosis is a long-term condition in which bones become weak and likely to break. Bone is constantly broken down and rebuilt, and osteoporosis develops when more bone is lost than replaced. It most often affects the hip, the bones of the spine, and the wrist. It is called a "silent" disease because it usually causes no symptoms until a bone breaks. Treatment can reduce the risk of broken bones.',
      symptoms: 'There are often no symptoms. The first sign is frequently a fracture after a minor fall or injury. Other possible signs, which can come from small breaks in spinal bones, are back pain, a curved spine or hunched posture, and getting shorter.',
      causes: 'Ageing and other risk factors can cause bone to be lost faster than it is replaced.',
      risk_factors: L(
        'Age (over 50) and menopause; being female, especially after menopause',
        'A parent with osteoporosis or hip fracture, a slim or thin-boned build',
        'Low calcium, vitamin D or protein intake, and being underweight',
        'Smoking, heavy alcohol use, and inactivity or prolonged bed rest',
        'Long-term steroid tablets and some other medicines; diabetes, rheumatoid arthritis, hormone, digestive and some other conditions'
      ),
      diagnosis: 'A doctor assesses your risk, asks about symptoms and previous fractures, may check height, posture, balance and muscle strength, and may arrange a bone density (DEXA) scan. A short questionnaire can estimate 10-year fracture risk. Screening is recommended for women aged 65 and over, and for younger postmenopausal women with risk factors.',
      treatment: L(
        'Medicines can slow bone loss or help the body build new bone; the choice depends on scan results, age and sex and is decided with a doctor',
        'Calcium-rich food, vitamin D from summer sunlight (and a supplement if advised), and a balanced diet',
        'Regular weight-bearing, strength and balance exercise, and steps to reduce the risk of falls',
        'Stop smoking and cut back on alcohol; HRT may be offered for menopause'
      ),
      complications: 'Fractures, most often of the hip, spine and wrist, which can follow even a minor fall. Recovery can take longer with age, and living with the condition can be physically and emotionally hard.',
      prevention: 'Enough calcium and vitamin D, regular physical activity, not smoking, limiting alcohol, a balanced diet, and reducing the risk of falls.',
      when_to_seek_care: 'See a doctor for back pain that is not improving after a few weeks, a spine that is curving or posture that is becoming hunched, or if you are worried about your risk. Get urgent advice after a recent fall or injury with pain that is not improving. Call ' + EMERGENCY + ' or go to hospital for severe pain after a fall or injury.',
    },
    refs: [
      nhs('Osteoporosis', 'https://www.nhs.uk/conditions/osteoporosis/'),
      mlp('Osteoporosis', 'https://medlineplus.gov/osteoporosis.html'),
    ],
    related: [['osteoarthritis', 'same_body_system'], ['rheumatoid-arthritis', 'shared_risk_factors'], ['back-pain', 'commonly_discussed_together']],
  },
  {
    name: 'Back pain', slug: 'back-pain', category: 'musculoskeletal', featured: true,
    aliases: ['lower back pain', 'backache', 'lumbago'],
    short: 'Very common, especially in the lower back. It usually improves within a few weeks, but can last longer or return.',
    sections: {
      overview: 'Back pain is very common, particularly lower back pain, and is one of the most common medical problems; about 8 in 10 people have it at some point. It ranges from a dull, constant ache to sudden sharp pain. It usually improves within a few weeks but can last longer or come back.',
      symptoms: 'Pain in the back, most often in the lower back, from a dull ache to a sudden sharp pain. Pain between the shoulders (upper back) should be checked by a doctor.',
      causes: 'The cause is often unclear and the pain often improves on its own. A common cause is a strain (pulled muscle) from an injury. Some conditions can cause it, including a slipped disc, sciatica (a trapped nerve) and ankylosing spondylitis. Very rarely it is a sign of something serious such as a broken bone, cancer or infection.',
      types: L(
        'Acute: lasts from days to weeks',
        'Chronic: lasts more than three months'
      ),
      treatment: L(
        'Stay active and keep up daily activities; avoid long periods in bed (more than a day or two can make it worse)',
        'Anti-inflammatory painkillers such as ibuprofen can help but may not suit everyone; paracetamol alone is not recommended for back pain; check with a pharmacist or doctor',
        'Ice or heat wrapped in a towel can help; back exercises and stretches, walking, swimming, yoga and pilates may help',
        'If pain persists after a few weeks: group exercise, physiotherapy, manual therapy, CBT, and for some people long-term lower back pain, a nerve procedure',
        'Surgery may be an option if a condition such as a slipped disc has not responded to other treatment'
      ),
      complications: 'Rarely, back pain can signal a serious problem such as a fracture, cancer or infection.',
      prevention: 'Staying active and avoiding long periods in bed help recovery. Good posture and ergonomics may reduce the chance of back problems.',
      when_to_seek_care: 'See a doctor if the pain is not improving after a few weeks of home treatment, stops daily activities, or worries you. Also see one for unintended weight loss, a lump or swelling, a change in back shape, pain that is worse at night or not eased by rest, pain that is worse with sneezing, coughing or bowel movements, or pain between the shoulders.\n\nGet urgent advice for back pain with feeling hot, cold, shivery or generally unwell, or severe pain that starts suddenly or gets worse quickly.\n\nCall ' + EMERGENCY + ' or go to hospital for pain, tingling, weakness or numbness in both legs, numbness around the genitals or anus, bladder or bowel changes including loss of control, sexual function changes, chest pain, or back pain after a serious accident. Do not drive yourself.',
    },
    refs: [
      nhs('Back pain', 'https://www.nhs.uk/conditions/back-pain/'),
      mlp('Back pain', 'https://medlineplus.gov/backpain.html'),
    ],
    related: [['osteoporosis', 'commonly_discussed_together'], ['osteoarthritis', 'same_body_system']],
  },
  {
    name: 'Eczema', slug: 'eczema', category: 'skin', featured: false,
    aliases: ['atopic eczema', 'atopic dermatitis', 'dermatitis'],
    short: 'A common itchy skin condition, most often starting in childhood, that flares up and settles. It is not contagious.',
    sections: {
      overview: 'Eczema is a term for several skin conditions, also called dermatitis. The most common type is atopic eczema (atopic dermatitis), which is itchy and most common in young children but can occur at any age. It cannot be cured but treatment can control it. It is not contagious, and it tends to be long-lasting, with flare-ups and periods of improvement.',
      symptoms: L(
        'Itchy skin; dry, cracked, crusty, scaly or thickened skin',
        'Red, white, purple or grey patches, depending on skin tone; blistering or bleeding',
        'Common sites: the face (especially in babies and toddlers), inside the elbows, behind the knees, hands and feet'
      ) + '\n\nScratching makes the skin redder, more swollen and itchier. Symptoms often start in babies and young children and tend to ease with age.',
      causes: 'The cause is not always known. Genetic and environmental factors are thought to play a part.',
      risk_factors: 'A parent with atopic eczema, or having asthma or hay fever yourself or in a close relative. Eczema may come with hay fever and asthma.',
      types: L(
        'Atopic eczema (the most common)',
        'Contact dermatitis, discoid eczema, pompholyx (dyshidrotic eczema) and varicose eczema',
        'Nummular and seborrhoeic eczema are also named'
      ),
      treatment: L(
        'Emollients (moisturisers) used often, and for washing instead of soap, are the mainstay',
        'Topical corticosteroid creams, lotions or gels are used to treat flare-ups; a doctor can prescribe them',
        'Other medicines, dressings or light therapy may be used in more severe cases, and a dermatologist referral may be made',
        'Support for mental wellbeing may be offered if the condition affects it'
      ),
      complications: 'Skin infection, including a serious one called eczema herpeticum that needs urgent care. Hay fever and asthma may develop, and eczema can affect mental health.',
      prevention: L(
        'Avoid known triggers: some soaps, detergents, fabrics, pollen, house-dust mites, pets or foods; heat or temperature changes; stress; and hormonal changes',
        'Moisturise at least twice a day, even when the skin is better; do not use aqueous cream',
        'Keep cool, keep nails short, use anti-scratch mittens for babies, and gently rub rather than scratch',
        'Do not change the diet unless a doctor advises it',
        'Emollients can catch fire on fabrics, so avoid smoking or naked flames near them'
      ),
      when_to_seek_care: 'See a doctor if you or your child have symptoms or if treatments are not helping. A pharmacist can advise on mild, dry, slightly itchy patches.\n\nGet urgent advice if the eczema is blistered, crusty, leaking fluid or has pus-filled spots, is painful, swollen or warm, suddenly worsens or spreads, or there is a high temperature or generally feeling unwell.',
    },
    refs: [
      nhs('Atopic eczema', 'https://www.nhs.uk/conditions/atopic-eczema/'),
      mlp('Eczema', 'https://medlineplus.gov/eczema.html'),
    ],
    related: [['psoriasis', 'same_body_system'], ['asthma', 'commonly_discussed_together'], ['scabies', 'commonly_discussed_together']],
  },
  {
    name: 'Acne', slug: 'acne', category: 'skin', featured: false,
    aliases: ['pimples', 'spots'],
    short: 'A common skin condition that causes spots, from a few to severe deep lumps, most common in teenagers and young adults.',
    sections: {
      overview: 'Acne is a common skin condition that causes spots, ranging from mild to severe. It is most common in teenagers and young adults, although anyone can get it. It is not serious but can cause scars, and many treatments exist.',
      symptoms: L(
        'Spots on the face, neck, back, chest and shoulders; oily or greasy skin',
        'Changes in skin colour or texture, scars, and skin that may feel hot or painful',
        'Mild acne has a few spots; severe acne has deep, painful lumps under the skin',
        'It can affect mental health, including anxiety, depression and low self-esteem'
      ),
      causes: 'Hair follicles become blocked with excess oil and dead skin cells, and bacteria grow in them, causing inflammation and pus. Hormone changes, such as in puberty, periods, pregnancy and menopause, probably play a role. Other factors include PCOS, rosacea, certain medicines, and greasy skin or hair products. The exact cause is not known.',
      risk_factors: 'Being a teenager or young adult; hormonal changes; certain medicines. Stress does not cause acne but can make it worse. Chocolate, greasy food and dirty skin are not shown to cause it.',
      types: L(
        'Whiteheads and blackheads',
        'Papules (raised red or pink bumps, or brown or purple on darker skin) and pustules (pus-filled bumps)',
        'Nodules and cysts: larger, sometimes painful lumps that can join together'
      ),
      treatment: L(
        'Pharmacy options include spot treatments with salicylic acid or benzoyl peroxide; ask a pharmacist for advice',
        'Prescription options from a doctor or dermatologist are usually stronger: retinoid and antibiotic creams or gels, and tablets including antibiotics, a hormone-related pill and isotretinoin'
      ),
      complications: 'Scarring, from spots or from picking them, such as shallow pitted scars, and effects on mental health.',
      prevention: L(
        'Wash skin twice a day with a gentle cleanser and remove make-up at night',
        'Use non-comedogenic (non-pore-clogging) products',
        'Wear loose, breathable clothing, especially when sweating',
        'Do not pick or squeeze spots, and do not scrub the skin'
      ),
      when_to_seek_care: 'See a doctor if self-treatment is not working, there are many spots or they are deep, painful or scarring, there are signs of skin infection (hot, swollen, red skin, which is harder to see on brown and black skin), or acne is affecting your mental health.',
    },
    refs: [
      nhs('Acne', 'https://www.nhs.uk/conditions/acne/'),
      mlp('Acne', 'https://medlineplus.gov/acne.html'),
    ],
    related: [['pcos', 'commonly_discussed_together'], ['eczema', 'same_body_system']],
  },
  {
    name: 'Type 1 diabetes', slug: 'type-1-diabetes', category: 'endocrine', featured: true,
    aliases: ['juvenile diabetes', 'insulin-dependent diabetes'],
    short: 'An autoimmune condition in which the body makes little or no insulin, so blood glucose stays too high. It needs lifelong insulin.',
    sections: {
      overview: 'In type 1 diabetes the body makes little or no insulin, so glucose stays too high in the blood. Insulin normally moves glucose into cells for energy. It is an autoimmune condition in which the immune system attacks the insulin-producing cells in the pancreas.',
      symptoms: L(
        'Frequent urination (often at night), strong thirst, tiredness and unintended weight loss',
        'Blurred vision, sweet or fruity breath, slow-healing cuts and recurrent infections such as thrush',
        'Tingling or numbness in the feet or hands'
      ) + '\n\nSymptoms can appear over days to weeks, and more slowly in adults.',
      causes: 'The immune system attacks insulin-producing cells. The exact trigger is not known; genes and environmental factors may play a part. It cannot be prevented.',
      risk_factors: 'Onset is usually in childhood or young adulthood but can happen at any age. Having a parent or sibling with type 1 diabetes, or other autoimmune conditions, raises the risk.',
      diagnosis: 'A doctor may do a finger-prick blood glucose test and a urine test. Suspected cases are referred to a hospital specialist, usually the same day, who confirms the type. An A1C blood test shows how well glucose has been controlled over time.',
      treatment: L(
        'Lifelong daily insulin, by several injections a day or an insulin pump; sometimes another diabetes medicine alongside it',
        'Regular blood glucose monitoring, carbohydrate counting, and plans for low glucose (hypos), high glucose and sick days',
        'Pumps and hybrid closed-loop systems are options in some cases',
        'Diabetes education courses and regular reviews are recommended'
      ),
      complications: 'Acute risks are very low blood glucose (hypos) and diabetic ketoacidosis (DKA), which is life-threatening. Long-term high glucose can damage the heart and blood vessels (heart disease, stroke), eyes, kidneys, nerves, feet (ulcers and infection) and gums.',
      prevention: 'Complications can be reduced by managing glucose, eating well, exercising, and not smoking. Carry fast-acting sugar for hypos, check your feet daily, drink alcohol only moderately and with food, and go to regular check-ups, including yearly foot checks and eye screening.',
      when_to_seek_care: 'Get urgent medical advice if you suspect type 1 diabetes, or if your vision changes, for example with worsening sight or new floaters. Call ' + EMERGENCY + ' or go to hospital if symptoms quickly worsen along with stomach pain, vomiting, drowsiness or confusion, or fast, deep breathing; these may signal DKA. See a doctor about foot pain, tingling, numbness or blisters.',
    },
    refs: [
      nhs('Type 1 diabetes', 'https://www.nhs.uk/conditions/type-1-diabetes/'),
      mlp('Type 1 diabetes', 'https://medlineplus.gov/diabetestype1.html'),
    ],
    related: [['type-2-diabetes', 'related'], ['hyperthyroidism', 'commonly_discussed_together'], ['coeliac-disease', 'commonly_discussed_together']],
  },
  {
    name: 'Hyperthyroidism (overactive thyroid)', slug: 'hyperthyroidism', category: 'endocrine', featured: false,
    aliases: ['overactive thyroid', 'thyrotoxicosis', 'Graves\' disease'],
    short: 'A condition in which the thyroid gland makes more thyroid hormone than the body needs.',
    sections: {
      overview: 'In hyperthyroidism the thyroid, a butterfly-shaped gland at the front of the neck, makes more thyroid hormone than the body needs. These hormones influence heart rate, temperature, energy use, digestion and mood. It is also called thyrotoxicosis, and it is usually treatable.',
      symptoms: L(
        'Nervousness, anxiety or irritability, mood swings and trouble sleeping',
        'Persistent tiredness or weakness, and heat intolerance',
        'Tremor, usually in the hands; a fast or irregular heartbeat',
        'Weight loss, frequent bowel movements or diarrhoea, and swelling in the neck from an enlarged thyroid (goitre)'
      ) + '\n\nIn adults over 60 symptoms can be atypical, such as loss of appetite or withdrawal, and may be mistaken for depression or dementia.',
      causes: 'Graves\' disease, an autoimmune condition in which antibodies overstimulate the thyroid, is the most common cause. Others are thyroid nodules, thyroiditis, too much iodine, taking too much thyroid hormone medicine, and some medicines.',
      risk_factors: 'Being female (it is far more common in women), recent pregnancy or childbirth, a family history of thyroid disease, thyroid surgery or goitre, pernicious anaemia, type 1 diabetes, and excess iodine intake.',
      diagnosis: 'A doctor asks about symptoms, examines you and arranges blood tests for thyroid function (TSH, T3, T4, and sometimes thyroid antibodies). Imaging such as a thyroid scan or ultrasound may be used to find the cause.',
      treatment: L(
        'Antithyroid medicines, often for 1 to 2 years or longer; they are not always a permanent cure',
        'Beta blockers can relieve symptoms',
        'Radioactive iodine treatment destroys thyroid cells; almost everyone later becomes underactive and needs thyroid hormone replacement',
        'Surgery is used in rare cases',
        'Each option has trade-offs; an endocrinologist usually guides the choice'
      ),
      complications: 'If untreated or poorly controlled: an irregular heartbeat with a risk of blood clots, stroke and heart failure; Graves\' eye disease (double vision, light sensitivity, eye pain, rarely vision loss); thinning bones; fertility problems; and pregnancy complications such as preterm birth, low birth weight and miscarriage. A sudden life-threatening flare-up called thyroid storm can occur.',
      prevention: 'There are no general prevention steps. Avoid excess iodine, and ask a provider which foods, supplements and medicines to avoid.',
      when_to_seek_care: 'See a doctor if you have symptoms. A thyroid storm is described as a sudden, life-threatening flare-up; if symptoms suddenly become severe, seek emergency care.',
    },
    refs: [
      nhs('Overactive thyroid (hyperthyroidism)', 'https://www.nhs.uk/conditions/overactive-thyroid-hyperthyroidism/'),
      mlp('Hyperthyroidism', 'https://medlineplus.gov/hyperthyroidism.html'),
    ],
    related: [['hypothyroidism', 'related'], ['type-1-diabetes', 'commonly_discussed_together']],
  },
  {
    name: 'Sickle cell disease', slug: 'sickle-cell-disease', category: 'blood', featured: false,
    aliases: ['sickle cell anaemia', 'sickle cell'],
    short: 'An inherited, lifelong condition affecting red blood cells that can cause anaemia, pain crises and organ damage.',
    sections: {
      overview: 'Sickle cell disease is a group of inherited red blood cell disorders. Abnormal haemoglobin makes red cells stiff and crescent-shaped. They break down early, which causes anaemia, and they can block blood flow, which causes severe pain crises. It is lifelong, but treatment can help manage it.',
      symptoms: L(
        'Pain in the bones, joints, muscles or chest, which can be severe (a pain crisis)',
        'Tiredness and weakness, swelling of the hands and feet, and tummy pain',
        'Breathing problems and frequent infections',
        'Blurred vision, fever, and a painful or persistent erection (priapism)'
      ) + '\n\nSymptoms usually start from around 5 to 6 months of age; early signs can include jaundice. Many people have flare-ups that come and go. Dehydration, sudden temperature change and stress can trigger a crisis, which can last from hours to weeks.',
      causes: 'It is inherited. A child needs two copies of the sickle gene, one from each parent. One copy gives sickle cell trait, which usually causes no disease but can be passed on.',
      risk_factors: 'It is more common in people with African, Caribbean, Mediterranean, South or Southeast Asian, or Middle Eastern ancestry.',
      diagnosis: 'A blood test shows sickle cell disease or trait, and genetic tests can confirm the diagnosis when results are unclear. Newborn heel-prick screening is done in many places, and carrier testing is available and offered in pregnancy.',
      treatment: L(
        'Care is usually led by a specialist team',
        'Pain relief, including stronger medicines for severe pain; antibiotics and vaccinations to prevent infection',
        'Hydroxycarbamide (hydroxyurea) can reduce the number of crises; hydroxyurea is not safe in pregnancy',
        'Blood transfusions and red cell exchange',
        'Newer treatments, including gene therapies for some people with repeated crises, exist',
        'A stem cell or bone marrow transplant can cure the disease but is risky and usually limited to severe childhood cases'
      ),
      complications: 'Stroke, eye problems, damage to the lungs, heart and kidneys, severe pain, anaemia and infections. Acute chest syndrome is a serious lung complication.',
      prevention: 'The disease itself cannot be prevented, but carrier testing and genetic counselling can inform family planning. To reduce crises, stay hydrated, avoid sudden temperature changes, keep vaccinations up to date, do gentle exercise, and avoid alcohol and smoking.',
      when_to_seek_care: 'See a doctor for help with symptoms and regular care. Call ' + EMERGENCY + ' or go to hospital for a crisis with severe pain, breathing difficulty or vomiting, a high temperature in someone with sickle cell disease, or a painful or persistent erection. Do not drive yourself.',
    },
    refs: [
      nhs('Sickle cell disease', 'https://www.nhs.uk/conditions/sickle-cell-disease/'),
      mlp('Sickle cell disease', 'https://medlineplus.gov/sicklecelldisease.html'),
    ],
    related: [['anaemia', 'related'], ['stroke', 'commonly_discussed_together']],
  },
  {
    name: 'Lung cancer', slug: 'lung-cancer', category: 'cancer', featured: false,
    aliases: [],
    short: 'Cancer that forms in lung tissue, most often linked to smoking. Early disease may have no symptoms.',
    sections: {
      overview: 'Lung cancer is cancer that forms in lung tissue, usually in the cells lining the airways. It is one of the most common cancers and the leading cause of cancer death in men and women. Early disease can have no symptoms, and it is sometimes found on a chest X-ray done for another reason.',
      symptoms: L(
        'A persistent cough, shortness of breath, and coughing up blood',
        'Chest or shoulder pain, wheezing, and chest infections that keep coming back or do not clear',
        'Weight loss, low appetite and tiredness',
        'Less commonly: swelling of the face or neck, trouble swallowing, persistent hoarseness, and finger clubbing'
      ),
      causes: 'The causes are not fully known. Lifestyle, genetic changes and environmental exposures are involved.',
      risk_factors: L(
        'Smoking is the most important factor, and secondhand smoke also raises risk',
        'A family history of lung cancer',
        'Workplace exposure to asbestos, arsenic, chromium, beryllium, nickel, soot or tar',
        'Radon gas, air pollution, and earlier chest radiotherapy',
        'COPD and HIV'
      ),
      types: 'Small cell and non-small cell lung cancer differ in how they grow and are treated; non-small cell is more common.',
      diagnosis: 'A doctor asks about symptoms, examines you and may arrange a chest X-ray or blood test. Specialist tests include a CT scan, bronchoscopy, a biopsy, and sputum tests. Staging tests such as MRI or PET scans show whether the cancer has spread, and gene testing can help guide treatment.',
      treatment: 'Treatment depends on the type and stage of the cancer, any genetic changes and general health, and often combines approaches.\n\n' + L(
        'Surgery to remove part or all of a lung',
        'Chemotherapy and radiotherapy',
        'Targeted medicines and immunotherapy',
        'Other local treatments, such as laser therapy or stents, are used in some cases'
      ) + '\n\nMost treatments do not cure advanced disease; the aim then is to slow it, ease symptoms and extend life, with palliative care support.',
      prevention: L(
        'Quit smoking and do not start',
        'Reduce exposure to hazardous substances at work and test homes for radon',
        'Stay active and eat plenty of fruit and vegetables',
        'Lung cancer screening, where offered, can detect it early'
      ),
      when_to_seek_care: 'See a doctor for a cough lasting more than 3 weeks or any of the other symptoms. Get urgent advice if you cough up blood. Call ' + EMERGENCY + ' or go to hospital for severe breathlessness or severe chest or upper back pain. Do not drive yourself.',
    },
    refs: [
      nhs('Lung cancer', 'https://www.nhs.uk/conditions/lung-cancer/'),
      mlp('Lung cancer', 'https://medlineplus.gov/lungcancer.html'),
    ],
    related: [['copd', 'shared_risk_factors'], ['tuberculosis', 'same_body_system'], ['pneumonia', 'same_body_system']],
  },
  {
    name: 'Cervical cancer', slug: 'cervical-cancer', category: 'cancer', featured: false,
    aliases: [],
    short: 'Cancer that starts in the cervix, almost always caused by long-lasting HPV infection and largely preventable by vaccination and screening.',
    sections: {
      overview: 'Cervical cancer is cancer that starts in the cells of the cervix, the narrow lower end of the womb that opens into the vagina. It usually develops slowly, and abnormal "precancer" cells may come first and can be treated before they turn into cancer.',
      symptoms: L(
        'Often none in the early stages',
        'Unusual vaginal bleeding: during or after sex, between periods, after menopause, or heavier periods than usual',
        'A change in vaginal discharge (it may be watery or bloody and have a strong smell), and pain during sex',
        'Pain in the lower back, pelvis or lower tummy',
        'If it has spread: bowel or bladder problems, blood in the urine, leg swelling and fatigue'
      ),
      causes: 'Almost all cases are caused by a long-lasting infection with a high-risk type of the human papillomavirus (HPV). HPV spreads through skin-to-skin genital contact, vaginal, anal or oral sex, and sharing sex toys. Most infections are cleared by the immune system within a year or two; persistent infection can slowly change cervical cells.',
      risk_factors: L(
        'A weakened immune system, for example with HIV or immune-suppressing medicines',
        'Smoking or secondhand smoke',
        'Several pregnancies or a first birth at a very young age, and long-term use of birth control pills',
        'Obesity, and exposure before birth to the medicine DES',
        'Most common from about 30 years of age. A total hysterectomy (womb and cervix removed) means it cannot occur'
      ),
      diagnosis: 'Screening uses a Pap smear and/or an HPV test. If cells look abnormal or symptoms suggest cancer, you are referred for colposcopy, a magnified look at the cervix, with a biopsy taken if needed. If cancer is confirmed, further tests (blood tests, CT, MRI, PET or chest X-ray, and sometimes an examination under anaesthetic) establish its stage.',
      treatment: 'Treatment depends on the size, type, location and spread of the cancer and your general health. It is often treatable.\n\n' + L(
        'Surgery is often the main treatment, especially for early cancer, ranging from removing part of the cervix to a hysterectomy',
        'Chemotherapy and radiotherapy (external or internal), alone or together',
        'Targeted medicines or immunotherapy for advanced or returning cancer',
        'Palliative care if cure is not possible'
      ),
      complications: 'Recovery from surgery can take a long time, treatments have side effects, and some affect fertility, which the care team discusses. If not treated, the cancer can spread to other parts of the body.',
      prevention: L(
        'HPV vaccination, best given before sexual activity; in many countries it is offered at ages 9 to 13',
        'Regular cervical screening where offered, with follow-up if results are abnormal',
        'Condoms lower HPV risk but do not fully protect',
        'Quitting smoking lowers risk'
      ),
      when_to_seek_care: 'See a doctor about any symptom, and promptly if symptoms change or worsen. Do not wait for your next screening invitation if you have symptoms. A doctor may refer you urgently if cancer is suspected.',
    },
    refs: [
      nhs('Cervical cancer', 'https://www.nhs.uk/conditions/cervical-cancer/'),
      mlp('Cervical cancer', 'https://medlineplus.gov/cervicalcancer.html'),
    ],
    related: [['breast-cancer', 'same_body_system'], ['hiv-and-aids', 'shared_risk_factors']],
  },
  {
    name: 'Dementia', slug: 'dementia', category: 'neurological', featured: false,
    aliases: ['Alzheimer\'s disease', 'memory loss'],
    short: 'A loss of mental functions such as memory, language and problem solving that is severe enough to disrupt daily life.',
    sections: {
      overview: 'Dementia is a loss of mental functions severe enough to disrupt daily life. Affected functions include memory, language, visual perception, problem solving, everyday tasks, and focus or attention. Mild forgetfulness is normal with age; dementia is not. This article is based on MedlinePlus.',
      symptoms: L(
        'Forgetfulness is often the first sign, followed by trouble reasoning and problem solving',
        'Getting lost in a familiar area, odd word choices, forgetting the names of close people, and losing old memories',
        'Needing help with tasks once done independently',
        'Emotional and personality changes, apathy, and loss of social inhibition',
        'Some types affect balance and movement'
      ) + '\n\nStages range from mild to fully dependent.',
      causes: L(
        'Alzheimer\'s disease, the most common type in older people, with abnormal protein plaques and tangles and loss of connections between nerve cells',
        'Lewy body dementia, with movement symptoms and abnormal protein deposits',
        'Frontotemporal disorders, which affect behaviour, language and emotion',
        'Vascular dementia, from changes in blood supply, often after stroke or hardened arteries',
        'Mixed dementia, with two or more types together',
        'Other conditions can cause dementia-like symptoms, such as Creutzfeldt-Jakob disease, Huntington\'s disease, repeated head injury and HIV'
      ),
      risk_factors: 'Ageing is the biggest factor. Others include smoking, uncontrolled diabetes, high blood pressure, heavy alcohol use, and a close family member with dementia.',
      diagnosis: 'A doctor takes a medical history, examines you, and tests thinking, memory and language. Blood tests, genetic tests and brain scans may be used, and a mental health evaluation checks whether a mental disorder contributes.',
      treatment: 'There is no cure for most types, including Alzheimer\'s and Lewy body dementia. Treatment aims to maintain function, manage behaviour and slow symptoms.\n\n' + L(
        'Medicines may temporarily help memory or thinking in some people; others treat anxiety, depression, sleep problems and muscle stiffness, and some cause strong side effects',
        'Occupational therapy and speech therapy',
        'Counselling for patients and families',
        'Music or art therapy'
      ),
      prevention: 'There is no proven way to prevent dementia. A healthy lifestyle may influence some risk factors, such as smoking, blood pressure and diabetes.',
      when_to_seek_care: 'See a doctor if you or someone close to you has memory or thinking changes that disrupt daily life, rather than waiting for them to get worse.',
    },
    refs: [
      mlp('Dementia', 'https://medlineplus.gov/dementia.html'),
      nhs('Dementia', 'https://www.nhs.uk/conditions/dementia/'),
    ],
    related: [['parkinsons-disease', 'same_body_system'], ['stroke', 'commonly_discussed_together'], ['hypertension', 'shared_risk_factors']],
  },
  {
    name: 'Heart attack', slug: 'heart-attack', category: 'cardiovascular', featured: true,
    aliases: ['myocardial infarction', 'MI'],
    short: 'A medical emergency in which blood flow to part of the heart is blocked, so heart muscle begins to die.',
    sections: {
      overview: 'A heart attack (myocardial infarction) is a blockage of blood flow to the heart. The heart muscle begins to die if it is not treated quickly, so it needs emergency hospital treatment. It is different from cardiac arrest, in which the heart stops and the person passes out, although a heart attack can trigger cardiac arrest.',
      symptoms: L(
        'Chest pain, often described as tight, squeezing or crushing, which may spread to the arm, neck or jaw; or pressure, fullness or a feeling like heartburn in the centre or left of the chest, which can come and go',
        'Shortness of breath, which can be the only symptom and can happen at rest',
        'Nausea, vomiting, an indigestion-like feeling, sweating or a cold sweat',
        'Pale, blue or grey skin, palpitations, dizziness or lightheadedness',
        'Women may more often feel unusually tired for no reason'
      ),
      causes: 'It is usually caused by a blood clot blocking blood flow to the heart. The most common underlying cause is coronary artery disease: plaque (cholesterol and other material) builds up in artery walls, can rupture, and a clot forms and blocks the artery. Less commonly, a severe spasm of a coronary artery cuts off blood flow.',
      risk_factors: L(
        'Smoking, high blood pressure, high cholesterol and diabetes',
        'Being overweight or obese, inactivity and stress',
        'A close relative who had a heart attack; age, sex, family history and ethnicity cannot be changed'
      ),
      diagnosis: 'An ECG and blood tests, and heart imaging. Further tests such as an echocardiogram and a coronary angiogram may follow.',
      treatment: L(
        'Hospital treatment depends on severity: medicines to clear blockages and improve blood flow, blood thinners, oxygen, angioplasty with a stent, or bypass surgery',
        'Long-term medicines afterwards may include antiplatelets, statins, and blood-pressure medicines such as ACE inhibitors and beta-blockers',
        'Cardiac rehabilitation, in person or remote'
      ),
      complications: 'Heart muscle damage and a higher risk of another heart attack. Recovery can take weeks, and for some people months or years. A heart attack cannot always be treated successfully, and some people die from it.',
      prevention: L(
        'Quit or never start smoking',
        'Manage cholesterol and blood pressure, and diabetes if you have it',
        'Keep a healthy weight, eat a balanced diet low in salt and saturated fat, and exercise regularly',
        'Cut down alcohol and manage stress. A heart attack cannot always be prevented'
      ),
      when_to_seek_care: 'Call ' + EMERGENCY + ' immediately for tight or squeezing chest pain, pain spreading to the arm, neck or jaw, severe difficulty breathing, pale, blue or grey lips or skin, or someone passing out, even if you are not sure it is a heart attack. Do not drive yourself to hospital. If the person stops breathing, start CPR if you know how.\n\nAfter a heart attack, tell a doctor about worsening breathlessness, or about anxiety or low mood.',
    },
    refs: [
      nhs('Heart attack', 'https://www.nhs.uk/conditions/heart-attack/'),
      mlp('Heart attack', 'https://medlineplus.gov/heartattack.html'),
    ],
    related: [['coronary-artery-disease', 'related'], ['high-cholesterol', 'shared_risk_factors'], ['hypertension', 'shared_risk_factors'], ['heart-failure', 'commonly_discussed_together']],
  },
  {
    name: 'High cholesterol', slug: 'high-cholesterol', category: 'cardiovascular', featured: false,
    aliases: ['hypercholesterolaemia', 'raised cholesterol', 'hyperlipidaemia'],
    short: 'Too much of a fatty substance called cholesterol in the blood, which usually causes no symptoms but raises the risk of heart disease and stroke.',
    sections: {
      overview: 'High cholesterol means there is too much of a fatty substance, cholesterol, in the blood. Cholesterol is found in all body cells and the body makes what it needs, but excess can combine with other substances in the blood to form plaque in artery walls (atherosclerosis), narrowing or blocking arteries. LDL is often called "bad" cholesterol and HDL "good" cholesterol.',
      symptoms: 'There are usually no symptoms. Only a blood test shows it.',
      causes: L(
        'An unhealthy lifestyle is the most common cause: a diet high in saturated fat, not exercising enough, smoking, stress and heavy alcohol use',
        'Inherited conditions such as familial hypercholesterolaemia, which starts at a young age',
        'Some other conditions and some medicines'
      ),
      risk_factors: L(
        'Being over 50, male or past menopause, and a family history',
        'South Asian or sub-Saharan African origin',
        'Diabetes, chronic kidney disease, HIV and lupus',
        'Certain medicines, such as steroids, some chemotherapy and some heart and acne medicines',
        'Being overweight or obese'
      ),
      diagnosis: 'A blood test, taken from the arm or as a finger-prick check at a pharmacy or health check. Fasting is only sometimes needed. A doctor may estimate your 10-year cardiovascular risk. As a guide, total cholesterol below 5 mmol/L is the usual target, but the right target depends on age and risk. Testing is recommended from childhood in some places, then about every 5 years, and more often for older people.',
      treatment: L(
        'Lifestyle changes come first: eat less saturated fat and more unsaturated fats, fish, nuts, fruit and vegetables; exercise; stop smoking; cut down alcohol',
        'Medicine is added if lifestyle alone is not enough or if the person is at high risk. Statins are the most common; other medicines such as ezetimibe or injections are used if statins do not work or cannot be taken',
        'Lifestyle changes continue alongside medicines',
        'Lipoprotein apheresis is used for some people with familial hypercholesterolaemia'
      ),
      complications: 'Plaque can rupture and cause clots that block arteries, leading to angina or a heart attack. Plaque in other arteries can cause stroke, carotid artery disease or peripheral arterial disease.',
      prevention: 'Healthy eating, regular activity, a healthy weight, not smoking, and limiting alcohol (avoid regularly drinking more than 14 units a week, and have drink-free days).',
      when_to_seek_care: 'Ask a doctor for a cholesterol test if you have never had one and you are over 40, overweight, or have a family history of high cholesterol or heart problems. No urgent test is needed for high cholesterol itself, but heart attack or stroke symptoms need emergency care at ' + EMERGENCY + '.',
    },
    refs: [
      nhs('High cholesterol', 'https://www.nhs.uk/conditions/high-cholesterol/'),
      mlp('Cholesterol', 'https://medlineplus.gov/cholesterol.html'),
    ],
    related: [['heart-attack', 'shared_risk_factors'], ['coronary-artery-disease', 'related'], ['hypertension', 'shared_risk_factors'], ['stroke', 'commonly_discussed_together']],
  },
  {
    name: 'Generalised anxiety disorder', slug: 'generalised-anxiety-disorder', category: 'mental-health', featured: false,
    aliases: ['GAD', 'anxiety'],
    short: 'A common mental health condition in which a person feels very anxious about many different things, on most days.',
    sections: {
      overview: 'Generalised anxiety disorder (GAD) is a common mental health condition in which a person often feels very anxious about many different things. The worries, about everyday matters such as health, money, work and family, are excessive and occur almost every day for at least 6 months. It is one of several anxiety disorders; panic disorder and phobias are others.',
      symptoms: L(
        'The main symptom is stress or worry that affects daily life and is hard to control',
        'Trouble sleeping, restlessness, irritability, poor concentration and tiredness',
        'Muscle tension, stomach problems, a pounding heartbeat or palpitations, dizziness, light-headedness and breathlessness',
        'Low mood or depression, and avoiding everyday activities'
      ) + '\n\nCaffeine, other substances and some medicines can make symptoms worse.',
      causes: 'No single obvious cause is usually found. Genetics, brain chemistry, stress and the environment may play a role.',
      risk_factors: L(
        'Another anxiety disorder, or close relatives with anxiety, depression or other mental health conditions',
        'Stressful or traumatic experiences, such as abuse or bullying, and early-life trauma',
        'A long-term painful condition such as arthritis, past drug or alcohol misuse, and thyroid problems or an irregular heartbeat',
        'It is more common in women'
      ),
      diagnosis: 'A doctor asks about your worries and physical symptoms; it helps to be open with them. GAD may be diagnosed when you have typical symptoms, worry about many things, find it hard to control the anxiety, it affects daily life, and you have felt anxious for at least 6 months. Tests may be used to rule out other causes.',
      treatment: 'Treatment can help, although it may take time.\n\n' + L(
        'Talking therapies, usually cognitive behavioural therapy (CBT), often tried before medicine; adults can self-refer to talking therapies in some places',
        'Medicine, usually an SSRI-type antidepressant or an anti-anxiety medicine; several may need to be tried',
        'Referral to a community mental health team is possible',
        'Support groups and stress management help'
      ),
      prevention: L(
        'Talk to someone, try self-help materials, practise breathing exercises or yoga',
        'Sleep enough, exercise regularly and eat regular meals',
        'Limit caffeine, and avoid alcohol, smoking, gambling or drugs to cope',
        'Try not to escape from anxious situations'
      ),
      when_to_seek_care: 'See a doctor if you think you may have GAD, or if you have been diagnosed and treatment is not helping.\n\nIf you or someone else is in a mental health crisis or emergency, get urgent help. Contact your local mental health crisis service, or call ' + EMERGENCY + ' if there is immediate danger.',
    },
    refs: [
      nhs('Generalised anxiety disorder in adults', 'https://www.nhs.uk/mental-health/conditions/generalised-anxiety-disorder/overview/'),
      mlp('Anxiety', 'https://medlineplus.gov/anxiety.html'),
    ],
    related: [['depression', 'commonly_discussed_together'], ['hyperthyroidism', 'commonly_discussed_together']],
  },
  {
    name: 'Parkinson\'s disease', slug: 'parkinsons-disease', category: 'neurological', featured: false,
    aliases: ['Parkinson disease', 'Parkinsons'],
    short: 'A progressive movement disorder in which nerve cells in the brain do not make enough dopamine, causing tremor, slowness and stiffness.',
    sections: {
      overview: 'Parkinson\'s disease is a condition in which parts of the brain become progressively damaged over many years. It is a movement disorder in which nerve cells in the brain do not make enough of a chemical called dopamine. Most people develop symptoms after age 50, and men are slightly more likely to be affected.',
      symptoms: 'The three main symptoms, together called parkinsonism, are:\n\n' + L(
        'Tremor, usually starting in a hand or arm and worse at rest',
        'Slowness of movement',
        'Stiff, inflexible muscles'
      ) + '\n\nSymptoms start gradually, often on one side of the body and later affect both. Other symptoms include balance problems and falls, loss of smell (sometimes years before), nerve pain, urinary problems, constipation, light-headedness on standing, sweating, swallowing difficulty, drooling and insomnia. Depression, anxiety, mild thinking problems and, in some people, dementia can also occur.',
      causes: 'It is caused by the loss of nerve cells in a part of the brain called the substantia nigra, which reduces dopamine. Why the cells are lost is unclear; genetic and environmental factors are believed to contribute, and it runs in families only rarely. Parkinsonism can also come from certain medicines (it usually improves when they are stopped), other progressive brain conditions, and small repeated strokes.',
      risk_factors: 'Mainly genetic and environmental factors. Links with pesticides, herbicides and pollution have been suggested, but the evidence is inconclusive.',
      diagnosis: 'No test conclusively confirms Parkinson\'s. Diagnosis is based on symptoms, medical history and a physical and neurological examination. A doctor may refer you to a specialist, and scans may be used to rule out other causes.',
      treatment: 'There is no cure, but treatment can reduce symptoms and maintain quality of life. People in the early stage may need no treatment but need regular monitoring.\n\n' + L(
        'Physiotherapy, occupational therapy, speech and language therapy and diet advice',
        'Medicines, most commonly levodopa, and also dopamine agonists, MAO-B inhibitors and COMT inhibitors; long-term levodopa can cause involuntary movements and on-off effects, so regular specialist review is needed',
        'Deep brain stimulation surgery can ease symptoms in some people but is not suitable for everyone'
      ),
      complications: 'Falls, dehydration and malnutrition from swallowing problems, and vulnerability to serious infections. Some medicines can cause hallucinations, confusion, compulsive behaviours and sudden sleepiness.',
      prevention: 'There is no known way to prevent Parkinson\'s. For living well: exercise regularly, eat a balanced diet, have a yearly flu vaccination, and check with your care team before using complementary therapies or herbal remedies such as St John\'s wort, which can interact with medicines.',
      when_to_seek_care: 'See a doctor about possible symptoms such as tremor, slowness or stiffness. After diagnosis, keep regular reviews with your specialist team, and report falls, swallowing problems or new confusion or hallucinations.',
    },
    refs: [
      nhs('Parkinson\'s disease', 'https://www.nhs.uk/conditions/parkinsons-disease/'),
      mlp('Parkinson\'s disease', 'https://medlineplus.gov/parkinsonsdisease.html'),
    ],
    related: [['dementia', 'same_body_system'], ['stroke', 'same_body_system']],
  },
];
