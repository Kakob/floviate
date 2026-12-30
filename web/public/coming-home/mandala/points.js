const points = [
  {
    name: 'Feet', color: '#ff647c',
    detail: 'Use the red spark above the indigo disc to find your footing.',
    prompts: {
      relief: 'Feel where your heels rest. Let the surface take their weight.',
      joy: 'Remember the feel of a favorite path under your feet.',
      belonging: 'Picture a second pair of footprints beside yours on a quiet beach.',
      focus: 'Follow the edge of the indigo disc around one full circle.',
      confidence: 'Imagine planting your feet just before you say something important.',
      rest: 'Let your toes settle into the warmth of a soft blanket.',
      alignment: 'Trace a red line from each heel to the center of the disc.'
    }
  },
  {
    name: 'Pelvis', color: '#ffac51',
    detail: 'Picture the golden shield around your hips as a place to settle.',
    prompts: {
      relief: 'Imagine setting a heavy bag down beside your seat.',
      joy: 'Recall the sway of your hips to a song you love.',
      belonging: 'Picture someone sliding over to make room for you on a bench.',
      focus: 'Notice where your weight rests on each side of your seat.',
      confidence: 'Feel the support beneath you as you picture making a choice.',
      rest: 'Imagine warm orange light pooling in the folds of your lap.',
      alignment: 'Follow the gold rim around your hips until it meets the orange point.'
    }
  },
  {
    name: 'Right waist', color: '#ffea60',
    detail: 'Let the yellow point mark the start of a small movement.',
    prompts: {
      relief: 'Picture a tight knot at your right waist loosening by one loop.',
      joy: 'Imagine a patch of afternoon sun warming your right side.',
      belonging: 'Remember a time you walked beside someone at an easy pace.',
      focus: 'Find one spot where your clothes touch your right waist.',
      confidence: 'Imagine turning slightly right to greet someone you want to meet.',
      rest: 'Picture the yellow point dimming like a bedside lamp.',
      alignment: 'Follow a yellow thread from your right waist toward the blue center.'
    }
  },
  {
    name: 'Left waist', color: '#5de397',
    detail: 'Use the green point to explore the space across your waist.',
    prompts: {
      relief: 'Imagine a waistband easing just enough for an easy breath.',
      joy: 'Picture a fresh green leaf unfurling beside your left hip.',
      belonging: 'Picture a friend pulling out the chair to your left.',
      focus: 'Notice how your left side feels different from your right.',
      confidence: 'Picture shifting your weight left to begin a deliberate step.',
      rest: 'Let the green light soften like sunlight passing through leaves.',
      alignment: 'Draw a green arc from your left side to the opposite yellow point.'
    }
  },
  {
    name: 'Belly', color: '#4eb8ff',
    detail: 'Return to the blue center whenever you want to follow your breath.',
    prompts: {
      alignment:'Imagine a blue ring widening as you breathe in, and settling as you breathe out.',
      relief:'Let your belly soften, just a little. How much of that weight can you set down?',
      joy:'Remember a laugh that started here, as a little flutter. Let it find you again.',
      belonging:'Think of a meal you shared with someone. What do you remember about sitting beside them?',
      focus:'Follow one breath at your belly, all the way to the beginning of the next.',
      confidence:'Imagine taking that first small step, with the same easy rhythm you feel here.',
      rest:'Picture a pool of deep blue water. Let the last ripple settle on its own.'
    }
  },
  {
    name: 'Right ribs', color: '#777aff',
    detail: 'Follow the indigo trace along your ribs to notice subtle changes.',
    prompts: {
      relief: 'Picture a little more room between the ribs on your right.',
      joy: 'Recall the first sound of a laugh you recognize instantly.',
      belonging: 'Imagine listening to a friend seated just to your right.',
      focus: 'Notice where the movement of one breath reaches your right side.',
      confidence: 'Imagine widening your stance as the indigo curve opens beside you.',
      rest: 'Let your right side settle as a wave slips back to sea.',
      alignment: 'Trace the indigo edge of one rib toward the golden center.'
    }
  },
  {
    name: 'Left ribs', color: '#c981ff',
    detail: 'Let the violet arc remind you to listen across both sides.',
    prompts: {
      relief: 'Imagine the violet curve giving your left side a little more space.',
      joy: 'Picture the light on your left brightening with a favorite memory.',
      belonging: 'Imagine someone beside you saying your name with affection.',
      focus: 'Keep your left ribs in mind while listening for a distant sound.',
      confidence: 'Picture making room for a flutter of nerves as you begin.',
      rest: 'Imagine violet dusk settling along the left side of your body.',
      alignment: 'Follow the violet arc toward its indigo partner across your ribs.'
    }
  },
  {
    name: 'Heart', color: '#ffe078',
    detail: 'Rest your attention where two turquoise pyramids turn around a golden point.',
    prompts: {
      relief: 'Imagine the golden center staying still while a worry circles past.',
      joy: 'Give a lovely detail from today one more moment in the light.',
      belonging: 'Picture two threads meeting here, one for you and one for a friend.',
      focus: 'Keep the gold point in view while noticing both moving shapes.',
      confidence: 'Remember a moment when you kept going through a difficult part.',
      rest: 'Picture the turning shapes slowing until their edges barely move.',
      alignment: 'Follow one turquoise edge, then its partner the opposite way.'
    }
  },
  {
    name: 'Right shoulder', color: '#a8ebff',
    detail: 'Follow the ice-blue line from your shoulder to an imagined gesture.',
    prompts: {
      relief: 'Imagine slipping a bag strap off your right shoulder.',
      joy: 'Picture lifting your right hand to wave at a welcome face.',
      belonging: 'Remember sharing an umbrella, shoulders close enough to touch.',
      focus: 'Trace the distance from your right shoulder to your little finger.',
      confidence: 'Picture your right hand reaching for the tool you need.',
      rest: 'Let the weight of your right arm sink into its support.',
      alignment: 'Follow a pale blue current from your shoulder down each finger.'
    }
  },
  {
    name: 'Left shoulder', color: '#446fff',
    detail: 'Use the deep blue point to notice what your shoulders carry together.',
    prompts: {
      relief: 'Let your left shoulder settle as if a coat just slipped off.',
      joy: 'Imagine a gentle dance beginning with one small lift of your shoulder.',
      belonging: 'Picture a friend walking on your left as you share a story.',
      focus: 'Notice the space between your left shoulder and your ear.',
      confidence: 'Picture finishing your thought after someone interrupts you.',
      rest: 'Feel the fabric beneath your left arm as it grows heavy.',
      alignment: 'Trace a deep blue line across both shoulders, then return to center.'
    }
  },
  {
    name: 'Throat', color: '#b3c4ff',
    detail: 'Use the pale light at your throat to rehearse a few words.',
    prompts: {
      relief: 'Let your tongue rest. Imagine leaving one sentence unfinished for now.',
      joy: 'Silently repeat a phrase that still makes you smile.',
      belonging: 'Imagine saying a few words that would help a newcomer feel welcome.',
      focus: 'Listen for the quiet space just after a sound ends.',
      confidence: 'Try the first sentence of a conversation in your own voice.',
      rest: 'Picture the last words of the day fading into pale blue.',
      alignment: 'Trace the line from the gold point through your throat to your crown.'
    }
  },
  {
    name: 'Crown', color: '#f5fcff',
    detail: 'Let the white point at your crown invite a wider view.',
    prompts: {
      relief: 'Imagine a little more open sky above a crowded thought.',
      joy: 'Picture looking up at the sky on a day you loved.',
      belonging: 'Imagine someone far away looking up at the same sky.',
      focus: 'Return to the white point whenever a thought catches your eye.',
      confidence: 'Picture the scene from above and find one possible next move.',
      rest: 'Imagine the white light softening behind a thin cloud.',
      alignment: 'Follow the center line upward until it meets the white point.'
    }
  },
  {
    name: 'Field', color: '#53ebd8',
    detail: 'Trace the curved threads around the figure to explore your personal space.',
    prompts: {
      relief: 'Imagine the nearest arc moving outward until you have enough room.',
      joy: 'Send a favorite color rippling along one of the curved threads.',
      belonging: 'Picture two circles touching at their edges, each with room inside.',
      focus: 'Follow one thread from your feet all the way overhead.',
      confidence: 'Imagine choosing how close someone stands while you speak.',
      rest: 'Picture the outer curves gathering around you like a light quilt.',
      alignment: 'Trace one teal current upward and follow its return on the other side.'
    }
  },
  {
    name: 'Halo', color: '#fff5a4',
    detail: 'Picture the golden disc above your head as a shelf for thoughts.',
    prompts: {
      relief: 'Set a question on the disc and leave it there for one breath.',
      joy: 'Imagine a happy scene projected on the underside of the disc.',
      belonging: 'Picture a circle of friends sharing the same pool of lamplight.',
      focus: 'Place one task on the disc. Which small detail comes into view?',
      confidence: 'Imagine your next step written clearly on the golden surface.',
      rest: 'Leave tomorrow’s list on the disc and let it drift upward.',
      alignment: 'Imagine the center of the disc hovering directly above the white point.'
    }
  },
  {
    name: 'Whole field', color: '#e1c1ff',
    detail: 'Take in the points, threads and discs together as one luminous shape.',
    prompts: {
      relief: 'Let your attention spread until the worry occupies just one small point.',
      joy: 'Imagine one bright memory lending its color to the entire figure.',
      belonging: 'Picture the room around you as part of this larger pattern.',
      focus: 'Hold the whole shape in view while noticing one ordinary breath.',
      confidence: 'Imagine yourself completing the next move from beginning to end.',
      rest: 'Let the layers fade one by one until only the room remains.',
      alignment: 'Follow the whole pattern from the lower disc to the upper glow and back.'
    }
  }
];

// Additional spoken cues paired with the written prompts for these points.
points[3].studio={
  "intro": "Trace the green arc across your waist. Let your breath move at its own pace.",
  "alignment": "Trace the arc to the green point on your left.",
  "relief": "Let your breathing find its own rhythm.",
  "joy": "Send a favorite color rippling along one of the curved threads.",
  "belonging": "Picture two chairs in a patch of orange evening light.",
  "focus": "Keep the breath in view.",
  "confidence": "Look down through your own eyes.",
  "rest": "Let the layers fade one by one until only the room remains."
}
points[5].studio={
  "intro": "Notice the space to the right of your ribs. Let your breath move at its own pace.",
  "alignment": "Follow the violet arc toward its indigo partner across your ribs.",
  "relief": "Imagine the nearest arc moving outward until you have enough room.",
  "joy": "Think of a small moment you enjoyed recently.",
  "belonging": "Bring someone whose company feels easy to mind.",
  "focus": "Follow one ordinary breath from its beginning to its end.",
  "confidence": "Remember a time you figured something out as you went.",
  "rest": "Notice one quiet detail of your next breath."
}
points[11].studio={
  "intro": "Follow one thread up the outside of the figure. Imagine it curling over the crown and returning down the center.",
  "alignment": "Imagine the center of the disc hovering directly above the white point.",
  "relief": "Set a question on the disc and leave it there for one breath.",
  "joy": "Let the whole scene come into view.",
  "belonging": "Think of one small way to make room for someone today.",
  "focus": "Let your eyes settle there.",
  "confidence": "Picture the disc above your head as a clear work surface.",
  "rest": "Imagine a white disc floating above your head."
}
