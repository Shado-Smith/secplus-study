// Exam and plan settings. Change the exam here, never in the code.
export const CONFIG = {
  exam: { code: 'SY0-701', name: 'CompTIA Security+', date: '2027-04-30', retires: '2027-06-11' },
  plan: { start: '2026-12-07', targetHours: 150, dailyGoalMin: 75, floorMin: 15, checkinCards: 3 },
  domains: [
    { n: 1, name: 'General security concepts', w: 12 },
    { n: 2, name: 'Threats, vulnerabilities, and mitigations', w: 22 },
    { n: 3, name: 'Security architecture', w: 18 },
    { n: 4, name: 'Security operations', w: 28 },
    { n: 5, name: 'Security program management and oversight', w: 20 }
  ],
  objectives: {
    '1.1': 'Compare and contrast various types of security controls',
    '1.2': 'Summarize fundamental security concepts',
    '1.3': 'Explain the importance of change management processes and the impact to security',
    '1.4': 'Explain the importance of using appropriate cryptographic solutions',
    '2.1': 'Compare and contrast common threat actors and motivations',
    '2.2': 'Explain common threat vectors and attack surfaces',
    '2.3': 'Explain various types of vulnerabilities',
    '2.4': 'Given a scenario, analyze indicators of malicious activity',
    '2.5': 'Explain the purpose of mitigation techniques used to secure the enterprise',
    '3.1': 'Compare and contrast security implications of different architecture models',
    '3.2': 'Given a scenario, apply security principles to secure enterprise infrastructure',
    '3.3': 'Compare and contrast concepts and strategies to protect data',
    '3.4': 'Explain the importance of resilience and recovery in security architecture',
    '4.1': 'Given a scenario, apply common security techniques to computing resources',
    '4.2': 'Explain the security implications of proper hardware, software, and data asset management',
    '4.3': 'Explain various activities associated with vulnerability management',
    '4.4': 'Explain security alerting and monitoring concepts and tools',
    '4.5': 'Given a scenario, modify enterprise capabilities to enhance security',
    '4.6': 'Given a scenario, implement and maintain identity and access management',
    '4.7': 'Explain the importance of automation and orchestration related to secure operations',
    '4.8': 'Explain appropriate incident response activities',
    '4.9': 'Given a scenario, use data sources to support an investigation',
    '5.1': 'Summarize elements of effective security governance',
    '5.2': 'Explain elements of the risk management process',
    '5.3': 'Explain the processes associated with third-party risk assessment and management',
    '5.4': 'Summarize elements of effective security compliance',
    '5.5': 'Explain types and processes associated with audits and assessments',
    '5.6': 'Given a scenario, implement security awareness practices',
    // Extra topics: new in SY0-801 (launched 17 Nov 2026). Not on SY0-701.
    '1.5': 'New in SY0-801: change management, threat scoring and frameworks',
    '2.6': 'Summarize threats and vulnerabilities associated with AI usage',
    '2.7': 'New in SY0-801: threat vectors and attack indicators',
    '2.8': 'New in SY0-801: vulnerabilities and attack surfaces',
    '3.5': 'New in SY0-801: cloud, SSE, OT and data architecture',
    '4.10': 'Apply AI and agentic automation to secure operations',
    '4.11': 'New in SY0-801: passkeys, access reviews and identity',
    '4.12': 'New in SY0-801: operations, response and investigation',
    '5.7': 'New in SY0-801: vendors, compliance, audits and training'
  },
  // Extra topics from the new exam. Practice questions only. They come after the
  // 28 SY0-701 topics and never count in the practice score.
  extra: { exam: 'SY0-801', ids: ['2.6', '2.7', '2.8', '4.10', '4.11', '4.12', '1.5', '3.5', '5.7'] },
  // Study order. It follows the Google certificate: Course 5 (assets, threats,
  // vulnerabilities) first, then Course 6 (detection and response), then the rest.
  order: ['2.1', '2.2', '2.3', '2.4', '2.5', '4.2', '4.3', '4.4', '4.8', '4.9', '4.1', '4.5', '4.6', '4.7',
          '1.1', '1.2', '1.3', '1.4', '3.1', '3.2', '3.3', '3.4', '5.1', '5.2', '5.3', '5.4', '5.5', '5.6',
          '2.6', '2.7', '2.8', '4.10', '4.11', '4.12', '1.5', '3.5', '5.7'],
  google: {
    courses: [
      'Foundations of Cybersecurity',
      'Play It Safe: Manage Security Risks',
      'Connect and Protect: Networks and Network Security',
      'Tools of the Trade: Linux and SQL',
      'Assets, Threats, and Vulnerabilities',
      'Sound the Alarm: Detection and Response',
      'Automate Cybersecurity Tasks with Python',
      'Put It to Work: Prepare for Cybersecurity Jobs',
      'Accelerate Your Job Search with AI'
    ],
    at: { course: 5, module: 3 }
  },
  banks: ['data/questions/bank-1.json', 'data/questions/bank-2.json', 'data/questions/bank-3.json', 'data/questions/bank-4.json',
          'data/questions/bank-5.json', 'data/questions/bank-6.json', 'data/questions/bank-7.json', 'data/questions/bank-8.json',
          'data/questions/bank-9.json', 'data/questions/bank-10.json', 'data/questions/bank-11.json'],
  video: { title: 'Professor Messer free SY0-701 course', url: 'https://www.professormesser.com/sy0-701-certification-course/' },
  tokenUrl: 'https://github.com/settings/personal-access-tokens/new'
};
