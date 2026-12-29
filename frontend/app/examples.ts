export const agents = [
  "Intent",
  "Proposer",
  "Critic",
  "Refiner",
  "Judge",
] as const;

export const examples = [
  {
    topic: "Science",
    prompt: "Why is the sky blue during the day and red at sunset?",
    direct: [
      "The sky looks blue because air molecules scatter blue light more than red light.",
      "At sunset, sunlight travels through more of the atmosphere. More blue light scatters away, so we see warmer colors like orange and red.",
    ],
    refined: [
      "**Sunlight contains many colors.** Air molecules scatter shorter wavelengths, like blue, more strongly than longer wavelengths, like red.",
      "**During the day**, that scattered blue light reaches your eyes from all across the sky.",
      "**At sunset**, light from the low Sun takes a longer path through the air. Much of the blue scatters out of that path, leaving the direct sunlight richer in reds and oranges.",
    ],
    notes: [
      "Explain both colors using one idea. Keep the explanation accessible to a curious reader with no physics background.",
      "Start with how air scatters different colors of sunlight. Then explain why the path through the atmosphere gets longer at sunset.",
      "Where does the scattered blue light go? The first answer should distinguish light arriving from across the sky from the beam coming straight from the Sun.",
      "Separate daytime and sunset into two short paragraphs. Follow the path of the light to the reader’s eyes in each one.",
      "The revision connects both colors to scattering and explains the observer’s viewpoint. A diagram could make the difference in path length even clearer.",
    ],
    scores: [5, 5, 4],
    change:
      "The revision explains why scattered blue light reaches your eyes from across the sky.",
  },
  {
    topic: "Programming",
    prompt: "When should I use a set instead of a list in Python?",
    direct: [
      "Use a set when you need unique items or fast membership checks. Use a list if you need to keep duplicates or preserve the order of your data.",
      "For example, a set can store unique user IDs.",
    ],
    refined: [
      "**Choose a set for membership.** To check whether a user has voted, store the IDs in a set and test “user_id in voters”. A lookup takes constant time on average.",
      "**Choose a list for sequence.** A list keeps repeated events in order and lets you retrieve an event by its position. A membership check may scan the whole list.",
      "**Need both?** Keep the ordered events in a list and a separate set of IDs for quick lookups.",
    ],
    notes: [
      "Give a Python learner a practical rule for choosing a collection.",
      "Compare duplicate handling, membership tests and order. Use a voter ID as a concrete example.",
      "The draft says a set is faster without saying which operation is faster. What if the app also needs an event history?",
      "Tie lookup time to the membership operation and explain why one app might use both collections.",
      "The decision rule is clear. The extra advice on keeping two collections goes beyond the question, and the answer could mention that set elements must be hashable.",
    ],
    scores: [5, 4, 4],
    change:
      "The revision shows how one app can use both collections for different jobs.",
  },
  {
    topic: "Writing",
    prompt: "How can I politely ask a teammate for feedback by Friday?",
    direct: [
      "Hi Alex,",
      "Could you please review my draft and send me your feedback by Friday? I’d appreciate your help.",
      "Thanks!",
    ],
    refined: [
      "**Subject — Quick review of the launch announcement**",
      "Hi Alex,",
      "Could you take a look at the launch announcement by Friday at noon? I’d especially like to know whether the opening makes the new feature clear.",
      "A couple of comments in the draft would be plenty. If Friday is tight, just let me know and I’ll adjust the schedule.",
      "Thanks for your help!",
    ],
    notes: [
      "Write a friendly request with a clear Friday deadline and a manageable ask.",
      "Draft a short note that names the task and thanks the reviewer.",
      "The reviewer has to guess what kind of feedback would help. There’s also no easy way to flag a scheduling conflict.",
      "Add one specific review question, a suggested format and a way to negotiate the deadline.",
      "The message is specific and considerate. It loses one point for relevance because the draft topic and noon deadline are invented details to customize.",
    ],
    scores: [5, 4, 5],
    change: "A focused review question makes the request easier to act on.",
  },
];
