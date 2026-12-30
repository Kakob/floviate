const journeys = [
  {
    id: "relief",
    title: "Set It Down",
    goal: "Relief",
    summary: "Trace the weight of a worry from your shoulders to the ground.",
    placeholder: "a conversation I keep replaying",
    fallback: "something you’ve been carrying today",
    steps: [
      { point: 1, name: "Find the ground", text: "Feel the weight of your heels. Picture a red disc beneath your feet, wide enough to stand on." },
      { point: 5, name: "Name the weight", text: "Bring {focus} to mind for a moment. Notice whether anything changes around the blue light at your belly." },
      { point: 9, name: "Loosen one thread", text: "Imagine a pale blue thread stretched across your right shoulder. As you breathe out, picture a little slack in it." },
      { point: 10, name: "Meet the other side", text: "Follow the thread across to your left shoulder. Let that side settle as much or as little as it wants." },
      { point: 2, name: "Feel the support", text: "Notice what’s supporting your hips. Imagine the thread hanging in a loose orange curve across your lap." },
      { point: 1, name: "Leave it here", text: "Let the thread unspool onto the disc below you. Feel your feet again. You can leave the question here for now." }
    ]
  },
  {
    id: "joy",
    title: "Stay a Little Longer",
    goal: "Joy",
    summary: "Spend a few extra breaths with the best detail of a small pleasure.",
    placeholder: "the first sip of coffee outside",
    fallback: "a small moment you enjoyed recently",
    steps: [
      { point: 8, name: "Catch a spark", text: "Think of {focus}. Imagine a speck of gold at the center of your chest, as small as a grain of sand." },
      { point: 3, name: "Find the color", text: "Follow a yellow thread to your right waist. What color or quality of light do you remember from that moment?" },
      { point: 4, name: "Listen again", text: "Trace the green arc across your waist. Listen for one sound from the scene, even a sound in the distance." },
      { point: 7, name: "Savor one detail", text: "Feel the movement of your left ribs. Let your favorite detail play again, slowly enough to catch something new." },
      { point: 12, name: "Widen the light", text: "Imagine the little spark reflected in the disc above your head. Let the whole scene come into view." },
      { point: 8, name: "Keep a word", text: "Return to the gold point at your chest. Pick a single word that could bring this moment back tomorrow." }
    ]
  },
  {
    id: "belonging",
    title: "Room for Two",
    goal: "Belonging",
    summary: "Picture a welcome, receive it, then find your own words to offer one.",
    placeholder: "a friend who makes me laugh",
    fallback: "someone whose company feels easy",
    steps: [
      { point: 2, name: "Take your seat", text: "Feel the surface beneath your hips. Picture two chairs in a patch of orange evening light. Settle into one." },
      { point: 6, name: "Invite someone in", text: "Bring {focus} to mind. Imagine the other chair filling. Notice the space to the right of your ribs." },
      { point: 7, name: "Receive a welcome", text: "Follow the violet light at your left ribs. Imagine hearing a familiar voice say, “I’m glad you’re here.”" },
      { point: 8, name: "Share the quiet", text: "Picture the two threads meeting at the golden point in your chest. Spend a breath together without filling the silence." },
      { point: 11, name: "Offer a reply", text: "Notice the space around your throat. Find a few words you’d genuinely like to say back. Try them silently." },
      { point: 8, name: "Carry it forward", text: "Let the chairs fade, keeping the warm light. Think of one small way to make room for someone today." }
    ]
  },
  {
    id: "focus",
    title: "Layers of Attention",
    goal: "Focus",
    summary: "Practice holding one steady point while sounds and sensations come and go.",
    placeholder: "the opening paragraph of my essay",
    fallback: "one task you want to begin",
    steps: [
      { point: 5, name: "Choose an anchor", text: "Rest your attention at the blue point on your belly. Follow one ordinary breath from its beginning to its end." },
      { point: 3, name: "Add a sensation", text: "Keep the breath in view. Add the feeling of fabric or air at the yellow point on your right waist." },
      { point: 4, name: "Add a sound", text: "Trace the arc to the green point on your left. Let one nearby sound join the feeling of your breath." },
      { point: 8, name: "Hold the center", text: "Imagine two turquoise pyramids turning in opposite directions around your chest. Let your eyes rest where their edges cross." },
      { point: 12, name: "Choose one action", text: "Picture the disc above your head as a clear work surface. Place {focus} there. What’s the first visible action?" },
      { point: 5, name: "Return on purpose", text: "Come back to the blue point for one breath. Rehearse that first action once, from your own point of view." }
    ]
  },
  {
    id: "confidence",
    title: "I Got It",
    goal: "Confidence",
    summary: "Rehearse a real first move, a moment of uncertainty, and your response.",
    placeholder: "my first job interview",
    fallback: "a challenge you’d like to take on",
    steps: [
      { point: 1, name: "Step into place", text: "Picture the beginning of {focus}. Look down through your own eyes. Imagine the red light beneath your feet in that scene." },
      { point: 9, name: "Begin the motion", text: "Feel your right shoulder. Picture a fine blue line running to your fingertips. What do your hands do first?" },
      { point: 10, name: "Meet a pause", text: "Move to the deep blue point on your left shoulder. Imagine a small surprise interrupting your plan. Give yourself a breath." },
      { point: 8, name: "Find your footing", text: "Watch the two blue arcs meet at your chest. Remember a time you figured something out as you went." },
      { point: 11, name: "Hear your voice", text: "Imagine the pale light at your throat. Say “I got it” in your own voice. Then name the next move." },
      { point: 3, name: "Follow through", text: "Let the yellow thread at your right waist draw you back into the scene. See yourself making that move, all the way through." }
    ]
  },
  {
    id: "rest",
    title: "Lights Down",
    goal: "Rest",
    summary: "Give unfinished thoughts a place to wait as the lights fade downward.",
    placeholder: "tomorrow’s list",
    fallback: "something that can wait until tomorrow",
    steps: [
      { point: 12, name: "Put it away", text: "Imagine a white disc floating above your head. Set {focus} on it, like a note you can pick up tomorrow." },
      { point: 11, name: "Quiet the words", text: "Let the disc drift out of view. Notice your tongue resting in your mouth and the pale light at your throat." },
      { point: 8, name: "Slow the turning", text: "Picture the two shapes turning around the gold point at your chest. Let them coast until they’re almost still." },
      { point: 5, name: "Dim the blue", text: "Let your breathing find its own rhythm. Imagine the blue light at your belly fading to the color of evening." },
      { point: 2, name: "Let yourself settle", text: "Feel the weight of your hips. Picture the orange light spreading thinly across the surface beneath you, like the last sunlight." },
      { point: 1, name: "Rest here", text: "At your feet, a small red ember glows. Let the rest of the picture go. There’s nothing else to follow." }
    ]
  }
];

journeys.unshift({
  id:"alignment", goal:"Alignment", title:"Two Currents",
  summary:"Trace a loop of light, then rest where the two turning pyramids meet.",
  placeholder:"a choice I’m weighing", fallback:"a choice you’ve been weighing",
  steps:[
    {point:1,name:"Find the base",text:"Notice what supports your feet. Picture a disc of light underneath them. Let your breath move at its own pace."},
    {point:13,name:"Trace a current",text:"Follow one thread up the outside of the figure. Imagine it curling over the crown and returning down the center."},
    {point:14,name:"Give it room",text:"Bring {focus} to mind. Imagine placing it in the golden oval overhead, where you can see it from a little distance."},
    {point:8,name:"Two directions",text:"Let one turquoise pyramid hold what draws you forward. Give the other what holds you back. Watch them turn together."},
    {point:5,name:"A still point",text:"Find the center where the shapes overlap. Let your eyes settle there. Notice one quiet detail of your next breath."},
    {point:15,name:"See the whole",text:"Soften your gaze until you can see the entire field. With both currents in view, what small step feels possible?"}
  ]
})
