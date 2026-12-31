// Six cues per recording, with space for playing between them.
export const interval = 20
export const practices = [
  {
    id: 'click', title: 'The pleasure of understanding', tone: '#8ce9e0',
    subtitle: 'Move a light halfway to a star.',
    closing: 'You can keep stepping, or let the light rest here.',
    cues: [
      'Rest a finger on the screen. Feel the glass. Let one breath come and go.',
      'See that little light? Imagine it traveling halfway to the star. Where would it land?',
      'Tap Step when you’re curious. Take a moment to watch it settle.',
      'Half the distance that’s left. Can you feel your mind reaching for the next spot?',
      'Try another step. Notice the instant a guess starts to feel familiar.',
      'You can leave a little space between the light and the star. Stay here as long as you like.'
    ]
  },
  {
    id: 'bloom', title: 'The moment before Run', tone: '#e4b5fa',
    subtitle: 'Change one number. Grow a flower.',
    closing: 'The flower is yours to play with for as long as you like.',
    cues: [
      'Let your shoulders soften. Give yourself a moment to make something just for the pleasure of seeing it.',
      'A line turns a little each time it draws a petal. Choose an angle that catches your eye.',
      'Before you tap Run, linger for a breath. What shape do you imagine?',
      'Go ahead when you’re ready. Watch the first few petals meet.',
      'Change the angle by a single degree. Run it again. What did that tiny change make possible?',
      'Let your eyes rest on a detail you like. You had a hand in making that.'
    ]
  },
  {
    id: 'flight', title: 'The feel of a turn', tone: '#ffda98',
    subtitle: 'Play with a line from Flight.',
    closing: 'Try another turn if you’re curious. The sky will stay open.',
    cues: [
      'Let your hand rest. Feel the weight of it before you ask it to move.',
      'Slide a finger across the sky. Watch how the little glider leans into the turn.',
      'Near the edge, the code softens your steering. See if you can feel where that happens.',
      'Try changing the number. Make the same slow turn again.',
      'Which turn feels more like the one you had in mind? Give your hand time to answer.',
      'Let go. Watch the wings return to level. Notice what it feels like to shape a movement.'
    ]
  },
  {
    id: 'focus', title: 'Layered focus', tone: '#acbfff',
    subtitle: 'Feel your hands as you read a line.',
    closing: 'Return to your own code whenever you’re ready.',
    cues: [
      'Bring to mind a little piece of code. It could be one you know by heart.',
      'Let your eyes rest on one line, or imagine it. Feel where your fingertips are resting.',
      'Follow a single value through that line. Where does it go?',
      'Let the question stay open. Notice the weight of your hands again, and the movement of your breath.',
      'Come back to the line. Is there a word, a shape, or a connection you see differently?',
      'You can keep exploring, or leave the line exactly as it is. Take one more easy breath.'
    ]
  }
]

export function step(x, star = 100) {
  return x + (star - x) / 2
}
export function angles(turn, petals = 72) {
  return Array.from({ length: petals }, (_, i) => (turn * i) % 360)
}
// The Flight edge multiplier, in a touch sketch with unit sensitivity.
// The width and bank limit belong to the sketch, not the camera detector.
export function bank(position, factor) {
  const x = Math.min(1, Math.max(-1, position))
  const edge = Math.abs(x) >= 0.75
  const gain = edge ? factor : 1
  return { edge, degrees: x * 42 * gain }
}
