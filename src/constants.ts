/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Subject } from './types';

export const SUBJECTS: Record<string, Subject> = {
  maths: {
    key: 'maths',
    label: 'Mathematics',
    icon: '📐',
    color: '#4F46E5',
    light: '#EEF2FF',
    chapters: [
      { name: 'Real Numbers' },
      { name: 'Polynomials' },
      { name: 'Pair of Linear Equations in Two Variables' },
      { name: 'Quadratic Equations' },
      { name: 'Arithmetic Progressions' },
      { name: 'Triangles' },
      { name: 'Coordinate Geometry' },
      { name: 'Introduction to Trigonometry' },
      { name: 'Applications of Trigonometry' },
      { name: 'Circles' },
      { name: 'Areas Related to Circles' },
      { name: 'Surface Areas and Volumes' },
      { name: 'Statistics' },
      { name: 'Probability' }
    ]
  },
  science: {
    key: 'science',
    label: 'Science',
    icon: '🔬',
    color: '#059669',
    light: '#ECFDF5',
    chapters: [
      { name: 'Chemical Reactions and Equations' },
      { name: 'Acid, Bases and Salts' },
      { name: 'Metals and Non-metals' },
      { name: 'Carbon and Its Compounds' },
      { name: 'Life Processes' },
      { name: 'Control and Coordination' },
      { name: 'How Do Organisms Reproduce?' },
      { name: 'Heredity' },
      { name: 'Light – Reflection and Refraction' },
      { name: 'The Human Eye and the Colourful World' },
      { name: 'Electricity' },
      { name: 'Magnetic Effects of Electric Current' },
      { name: 'Our Environment' }
    ]
  },
  sst: {
    key: 'sst',
    label: 'Social Studies',
    icon: '🌏',
    color: '#D97706',
    light: '#FFFBEB',
    chapters: [
      { name: 'The Rise of Nationalism in Europe' },
      { name: 'Nationalism in India' },
      { name: 'The Making of a Global World' },
      { name: 'The Age of Industrialisation' },
      { name: 'Print Culture and the Modern World' },
      { name: 'Resources and Development' },
      { name: 'Forest and Wildlife Resources' },
      { name: 'Water Resources' },
      { name: 'Agriculture' },
      { name: 'Minerals and Energy Resources' },
      { name: 'Manufacturing Industries' },
      { name: 'Lifelines of National Economy' },
      { name: 'Power Sharing' },
      { name: 'Federalism' },
      { name: 'Gender, Religion and Caste' },
      { name: 'Political Parties' },
      { name: 'Outcomes of Democracy' },
      { name: 'Development' },
      { name: 'Sectors of the Indian Economy' },
      { name: 'Money and Credit' },
      { name: 'Globalisation and the Indian Economy' }
    ]
  },
  english: {
    key: 'english',
    label: 'English',
    icon: '📖',
    color: '#DB2777',
    light: '#FDF2F8',
    chapters: [
      { name: 'A Letter to God' },
      { name: 'Nelson Mandela: Long Walk to Freedom' },
      { name: 'Two Stories about Flying' },
      { name: 'From the Diary of Anne Frank' },
      { name: 'Glimpses of India' },
      { name: 'Mijbil the Otter' },
      { name: 'Madam Rides the Bus' },
      { name: 'The Sermon at Benares' },
      { name: 'The Proposal' },
      { name: 'A Triumph of Surgery' },
      { name: "The Thief's Story" },
      { name: 'The Midnight Visitor' },
      { name: 'A Question of Trust' },
      { name: 'Footprints without Feet' },
      { name: 'The Making of a Scientist' },
      { name: 'The Necklace' },
      { name: 'Bholi' },
      { name: 'The Book That Saved the Earth' },
      { name: 'Grammar & Writing Skills' }
    ]
  },
  hindi: {
    key: 'hindi',
    label: 'Hindi Course A',
    icon: '✍️',
    color: '#E8500A',
    light: '#FFF8F4',
    chapters: [
      { name: 'सूरदास के पद' },
      { name: 'राम-लक्ष्मण-परशुराम संवाद' },
      { name: 'उत्साह, अट नहीं रही है (निराला)' },
      { name: 'यह दंतुरित मुसकान, फसल (नागार्जुन)' },
      { name: 'जयशंकर प्रसाद – आत्मकथ्य' },
      { name: 'मंगलेश डबराल – संगतकार' },
      { name: 'स्वयं प्रकाश – नेताजी का चश्मा' },
      { name: 'रामवृक्ष बेनीपुरी – बालगोबिन भगत' },
      { name: 'यशपाल – लखनवी अंदाज़' },
      { name: 'मन्नू भंडारी – एक कहानी यह भी' },
      { name: 'यतींद्र मिश्र – नौबतखाने में इबादत' },
      { name: 'भदंत आनंद कौसल्यायन – संस्कृति' },
      { name: 'शिवपूजन सहाय – माता का आँचल' },
      { name: 'मधु कांकरिया – साना-साना हाथ जोड़ि' },
      { name: 'अज्ञेय – मैं क्यों लिखता हूँ?' },
      { name: 'व्याकरण – वाक्य, वाच्य, पद-परिचय, अलंकार' }
    ]
  },
  hindi_b: {
    key: 'hindi_b',
    label: 'Hindi Course B',
    icon: '📚',
    color: '#F97316',
    light: '#FFF7ED',
    chapters: [
      { name: 'कबीर – साखी' },
      { name: 'मीरा – पद' },
      { name: 'बिहारी – दोहे' },
      { name: 'मैथिलीशरण गुप्त – मनुष्यता' },
      { name: 'सुमित्रानंदन पंत – पर्वत प्रदेश में पावस' },
      { name: 'तोप (वीरेन डंगवाल)' },
      { name: 'आत्मत्राण (रवींद्रनाथ ठाकुर)' },
      { name: 'बड़े भाई साहब (प्रेमचंद)' },
      { name: 'डायरी का एक पन्ना' },
      { name: 'तताँरा-वामीरो कथा' },
      { name: 'तीसरी कसम के शिल्पकार शैलेंद्र' },
      { name: 'अब कहाँ दूसरे के दुख से दुखी होने वाले' },
      { name: 'पतझड़ में टूटी पत्तियाँ' },
      { name: 'कारतूस (हबीब तनवीर)' },
      { name: 'हरिहर काका' },
      { name: 'सपनों के-से दिन' },
      { name: 'टोपी शुक्ला' },
      { name: 'व्याकरण – पदबंध, समास, मुहावरे' }
    ]
  },
  marathi: {
    key: 'marathi',
    label: 'Marathi (अक्षरभारती)',
    icon: '🪔',
    color: '#7C3AED',
    light: '#F5F3FF',
    chapters: [
      { name: 'तू बुद्धी दे (प्रार्थना)' },
      { name: 'संतवाणी: (अ) अंकिला मी दास तुझा, (आ) योगी सर्वकाळ सुखदाता' },
      { name: 'शाल (रा. ग. जाधव)' },
      { name: 'उपास (पु. ल. देशपांडे)' },
      { name: 'मोठ्यांचे बालपण (स्थूलवाचन)' },
      { name: 'दोन दिवस (कविता)' },
      { name: 'गवताचे पाते (वि. स. खांडेकर)' },
      { name: 'वाटणी (व्यंकटेश माडगूळकर)' },
      { name: 'आश्वासक चित्र (कविता)' },
      { name: 'रंग साहित्याचे' },
      { name: 'जंगल डायरी (अतुल धामणकर)' },
      { name: 'गोष्ट एका माणसाची (स्थूलवाचन)' },
      { name: 'आकाशी झेप घे रे (कविता)' },
      { name: 'खरा नागरिक (सुहास बारटक्के)' },
      { name: 'भरतवाक्य (कविता)' },
      { name: 'कर्ते सुधारक कर्वे' },
      { name: 'व्युत्पत्ती कोश (स्थूलवाचन)' },
      { name: 'व्याकरण व भाषिक अभ्यास (समास, वाक्प्रचार, शब्दसंपत्ती)' },
      { name: 'उपयोजित लेखन (पत्रलेखन, सारांश, बातमी, निबंध)' }
    ]
  }
};

export const CLASS_SUBJECTS: Record<string, Record<string, Subject>> = {
  "CBSE Class 10": SUBJECTS,
  "CBSE Class 9": {
    maths: {
      key: 'maths',
      label: 'Mathematics',
      icon: '📐',
      color: '#4F46E5',
      light: '#EEF2FF',
      chapters: [
        { name: 'Orienting Yourself: The Use of Coordinates' },
        { name: 'Introduction to Linear Polynomials' },
        { name: 'The World of Numbers' },
        { name: 'Exploring Algebraic Identities' },
        { name: 'I’m Up and Down, and Round and Round' },
        { name: 'Measuring Space: Perimeter and Area' },
        { name: 'The Mathematics of Maybe: Introduction to Probability' },
        { name: 'Predicting What Comes Next: Exploring Sequences and Progressions' }
      ]
    },
    science: {
      key: 'science',
      label: 'Science',
      icon: '🔬',
      color: '#059669',
      light: '#ECFDF5',
      chapters: [
        { name: 'Exploration: Entering the World of Secondary Science' },
        { name: 'Cell: The Building Block of Life' },
        { name: 'Tissues in Action' },
        { name: 'Describing Motion Around Us' },
        { name: 'Exploring Mixtures and Their Separation' },
        { name: 'How Forces Affect Motion' },
        { name: 'Work, Energy, and Simple Machines' },
        { name: 'Journey Inside the Atom' },
        { name: 'Atomic Foundations of Matter' },
        { name: 'Sound Waves: Characteristics and Applications' },
        { name: 'Reproduction: How Life Continues' },
        { name: 'Patterns in Life: Diversity and Classification' },
        { name: 'Earth as a System: Energy, Matter, and Life' }
      ]
    },
    sst: {
      key: 'sst',
      label: 'Social Studies',
      icon: '🌏',
      color: '#D97706',
      light: '#FFFBEB',
      chapters: [
        { name: 'Social Science: Meaning, Scope, and Importance' },
        { name: 'Landforms: Earth’s Living Canvas' },
        { name: 'The Dynamic Atmosphere and Changing Climate' },
        { name: 'The Earliest People: The Stone Age' },
        { name: 'Harappan and Contemporary Mesopotamian Civilisation' },
        { name: 'Egyptian and Chinese Civilisations' },
        { name: 'Vedic Age' },
        { name: 'Rise of Kingdoms, and Republics and Early Empires' },
        { name: 'Understanding Democracy' },
        { name: 'Elections in a Democracy' },
        { name: 'Why Choices Matter: The Basics of Economics' },
        { name: 'Why Prices Change: The Story of Demand and Supply' },
        { name: 'Water in the Oceans' },
        { name: 'Disaster Preparedness and Regulatory Frameworks' },
        { name: 'Forests, Biodiversity and Livelihoods' },
        { name: 'Conservation and Livelihoods in Forest Areas' },
        { name: 'Early Medieval India' },
        { name: 'Later Medieval India' },
        { name: 'Ancient India' },
        { name: 'India from 750 CE to 1200 CE' },
        { name: 'The Idea of Authority' },
        { name: 'Entrepreneurship and Startups' },
        { name: 'Financial Planning, Investment and Taxation' }
      ]
    },
    english: {
      key: 'english',
      label: 'English',
      icon: '📖',
      color: '#DB2777',
      light: '#FDF2F8',
      chapters: [
        { name: 'How I Taught My Grandmother to Read' },
        { name: 'Bharat Our Land' },
        { name: 'The Pot Maker' },
        { name: 'Gifts of Grace: Honouring Our Vocations' },
        { name: 'Winds of Change' },
        { name: 'Canvas of Soil' },
        { name: 'Vitamin-M' },
        { name: 'I Cannot Remember My Mother' },
        { name: 'The World of Limitless Possibilities' },
        { name: 'Nine Gold Medals' },
        { name: 'Twin Melodies' },
        { name: 'A Friend Found in Music' },
        { name: 'Carrier of Words' },
        { name: 'Words' },
        { name: 'Follow That Dream' },
        { name: 'Believe in Yourself' }
      ]
    },
    hindi: {
      key: 'hindi',
      label: 'Hindi (Ganga)',
      icon: '✍️',
      color: '#E8500A',
      light: '#FFF8F4',
      chapters: [
        { name: 'दो बैलों की कथा (प्रेमचंद)' },
        { name: 'क्या लिखूँ? (पदुमलाल पुन्नालाल बख्शी)' },
        { name: 'संवादहीन (शेखर जोशी)' },
        { name: 'ऐसी भी बातें होती हैं (यतीन्द्र मिश्र)' },
        { name: 'आखिरी चट्टान तक (मोहन राकेश)' },
        { name: 'रीढ़ की हड्डी (जगदीशचंद्र माथुर)' },
        { name: 'मैं और मेरा देश (कन्हैयालाल मिश्र)' },
        { name: 'पद (रैदास)' },
        { name: 'राम-लक्ष्मण-परशुराम संवाद (तुलसीदास)' },
        { name: 'भारति, जय, विजयकरे! (सूर्यकांत त्रिपाठी \'निराला\')' },
        { name: 'झाँसी की रानी (सुभद्रा कुमारी चौहान)' },
        { name: 'घर की याद (भवानीप्रसाद मिश्र)' }
      ]
    },
    marathi: {
      key: 'marathi',
      label: 'Marathi (अक्षरभारती)',
      icon: '🪔',
      color: '#7C3AED',
      light: '#F5F3FF',
      chapters: [
        { name: 'सर्वात्मका सर्वेश्वरा (प्रार्थना)' },
        { name: 'संतवाणी: धरिला पंढरीचा चोर' },
        { name: 'बेटा, मी ऐकतो आहे!' },
        { name: 'जीआयपी रेल्वे' },
        { name: 'काझीरंगा' },
        { name: 'या झोपडीत माझ्या' },
        { name: 'दुपार' },
        { name: 'मातीची भांडी (स्थूलवाचन)' },
        { name: 'उजाड उजाड झाले अंगण' },
        { name: 'कुलूप' },
        { name: 'आभाळातल्या पाऊलवाटा' },
        { name: 'विश्वकोश (स्थूलवाचन)' },
        { name: 'विषय व्याकरण अभ्यास' }
      ]
    }
  },
  "CBSE Class 8": {
    maths: {
      key: 'maths',
      label: 'Mathematics',
      icon: '📐',
      color: '#4F46E5',
      light: '#EEF2FF',
      chapters: [
        { name: 'Rational Numbers' },
        { name: 'Linear Equations in One Variable' },
        { name: 'Understanding Quadrilaterals' },
        { name: 'Data Handling' },
        { name: 'Squares and Square Roots' },
        { name: 'Cubes and Cube Roots' },
        { name: 'Comparing Quantities' },
        { name: 'Algebraic Expressions and Identities' },
        { name: 'Mensuration' },
        { name: 'Exponents and Powers' },
        { name: 'Direct and Inverse Proportions' },
        { name: 'Factorisation' },
        { name: 'Introduction to Graphs' }
      ]
    },
    science: {
      key: 'science',
      label: 'Science',
      icon: '🔬',
      color: '#059669',
      light: '#ECFDF5',
      chapters: [
        { name: 'Crop Production and Management' },
        { name: 'Microorganisms: Friend and Foe' },
        { name: 'Coal and Petroleum' },
        { name: 'Combustion and Flame' },
        { name: 'Conservation of Plants and Animals' },
        { name: 'Reproduction in Animals' },
        { name: 'Reaching the Age of Adolescence' },
        { name: 'Force and Pressure' },
        { name: 'Friction' },
        { name: 'Sound' },
        { name: 'Chemical Effects of Electric Current' },
        { name: 'Some Natural Phenomena' },
        { name: 'Light' }
      ]
    },
    sst: {
      key: 'sst',
      label: 'Social Studies',
      icon: '🌏',
      color: '#D97706',
      light: '#FFFBEB',
      chapters: [
        { name: 'How, When and Where' },
        { name: 'From Trade to Territory' },
        { name: 'Ruling the Countryside' },
        { name: 'Tribals, Dikus and Golden Age' },
        { name: 'When People Rebel: 1857' },
        { name: 'Colonisation and the City' },
        { name: 'Weavers, Iron Smelters and Factories' },
        { name: 'Civilising the "Native", Educating the Nation' },
        { name: 'Women, Caste and Reform' },
        { name: 'The Changing World of Visual Arts' },
        { name: 'The Making of National Movement' },
        { name: 'India After Independence' },
        { name: 'Resources' },
        { name: 'Land, Soil, Water, Wildlife' },
        { name: 'Mineral and Power Resources' },
        { name: 'Agriculture' },
        { name: 'Industries' },
        { name: 'Human Resources' },
        { name: 'The Indian Constitution' },
        { name: 'Understanding Secularism' },
        { name: 'Why do we need a Parliament?' },
        { name: 'Understanding Laws' },
        { name: 'Judiciary' },
        { name: 'Understanding Our Criminal Justice System' },
        { name: 'Confronting Marginalisation' },
        { name: 'Public Facilities' },
        { name: 'Law and Social Justice' }
      ]
    },
    english: {
      key: 'english',
      label: 'English',
      icon: '📖',
      color: '#DB2777',
      light: '#FDF2F8',
      chapters: [
        { name: 'The Best Christmas Present in the World' },
        { name: 'The Tsunami' },
        { name: 'Glimpses of the Past' },
        { name: 'Bepin Choudhury\'s Lapse of Memory' },
        { name: 'The Summit Within' },
        { name: 'This is Jody\'s Fawn' },
        { name: 'A Visit to Cambridge' },
        { name: 'A Short Monsoon Diary' },
        { name: 'How the Camel got his hump' },
        { name: 'Children at work' },
        { name: 'The Selfish Giant' },
        { name: 'The Treasure Within' },
        { name: 'Princess September' },
        { name: 'The Fight' },
        { name: 'Jalebis' },
        { name: 'Ancient Education System of India' },
        { name: 'Grammar & Writing Skills' }
      ]
    },
    hindi: {
      key: 'hindi',
      label: 'Hindi Course A',
      icon: '✍️',
      color: '#E8500A',
      light: '#FFF8F4',
      chapters: [
        { name: 'ध्वनि (निराला)' },
        { name: 'लाख की चूड़ियाँ' },
        { name: 'बस की यात्रा' },
        { name: 'दीवानों की हस्ती' },
        { name: 'चिट्ठियों की अनूठी दुनिया' },
        { name: 'भगवान के डाकिये' },
        { name: 'कबीर की साखियाँ' },
        { name: 'कामचोर' },
        { name: 'सुदामा चरित' },
        { name: 'जहाँ पहिया है' },
        { name: 'पानी की कहानी' },
        { name: 'सूरदास के पद' },
        { name: 'व्याकरण अभ्यास' }
      ]
    },
    hindi_b: {
      key: 'hindi_b',
      label: 'Hindi Course B',
      icon: '📚',
      color: '#F97316',
      light: '#FFF7ED',
      chapters: [
        { name: 'उठो धरा के वीर सपूतों' },
        { name: 'अन्याय के खिलाफ' },
        { name: 'समय की शिला पर' },
        { name: 'हार की जीत' },
        { name: 'हम भी किसी से कम नहीं' },
        { name: 'व्याकरण – संज्ञा सर्वनाम' }
      ]
    },
    marathi: {
      key: 'marathi',
      label: 'Marathi (अक्षरभारती)',
      icon: '🪔',
      color: '#7C3AED',
      light: '#F5F3FF',
      chapters: [
        { name: 'हे मायभूमी (प्रार्थना)' },
        { name: 'आम्ही चालू हा पुढे वारसा' },
        { name: 'लाखाच्या कोटीच्या गोष्टी' },
        { name: 'नंदादीप' },
        { name: 'सुरांची जादूगिरी' },
        { name: 'खेळांचे महत्त्व' },
        { name: 'व्याकरण अभ्यास' }
      ]
    }
  }
};

export const ALL_CBSE_CHAPTERS = Object.values(SUBJECTS).flatMap(sub => 
  sub.chapters.map(ch => ({ subject: sub.label, chapter: ch.name }))
);
