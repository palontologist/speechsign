export type PhrasePack = {
  id: string;
  name: string;
  phrases: string[];
};

/**
 * Starter phrase engrams for the two-way Relay mode.
 * Each phrase is spoken directly (no sign recognition), so it costs no API
 * input-seconds and keeps working when the network is unavailable.
 */
export const PHRASE_PACKS: PhrasePack[] = [
  {
    id: 'clinic',
    name: 'Clinic / pharmacy',
    phrases: [
      "Hi, I'm Deaf. I use sign language.",
      'I have an appointment.',
      'Can you write it down, please?',
      'Do you have a text option instead of calling?',
      'I need an interpreter for this appointment.',
      'Can you show me where to wait?',
    ],
  },
  {
    id: 'counter',
    name: 'Counter / customer service',
    phrases: [
      "Hi, I'm Deaf. How can you help me today?",
      'Could you look at me when you speak?',
      'Please speak a little slower.',
      'Can you repeat that in writing?',
      "I'd like to pay for this.",
      'Thank you, I appreciate your patience.',
    ],
  },
  {
    id: 'phone',
    name: 'Calls',
    phrases: [
      "Hi, I'm Deaf. I'm using an app to speak for me.",
      "I can't use the phone. Can we text or email?",
      'Please hold while I sign my reply.',
      'Can you send a text confirmation?',
      'What is the best number or email to reach you?',
    ],
  },
  {
    id: 'emergency',
    name: 'Emergency',
    phrases: [
      "I'm Deaf. I use sign language.",
      'Please write down what you need from me.',
      'I need medical help.',
      'Can you show me where to go?',
      "Please don't call me. Text or write instead.",
    ],
  },
];
