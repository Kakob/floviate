// The selected moment is the first scene. Each ending also works straight
// after that original scene, without any of the intervening detail.
const echoes = {
  r0: {
    image: 'the spoon beside your bowl',
    continuation: [
      'You sit. A bowl slides into the space between your hands.',
      'The spoon from the stove dips down into the pot again.',
      'You hear that little tap a second time, much closer.',
      'They’re filling their own bowl and pulling up a chair.',
      'Now there are two spoons going quietly to work on the soup.'
    ],
    messages: [
      'I heard the spoon before I saw the soup.',
      'I could smell it from my chair.',
      'I found a place already set for me.',
      'I let myself sit right down.',
      'I can feel the warmth reaching my face.',
      'I’m so glad somebody set a place for me.'
    ]
  },
  r1: {
    image: 'the dry cuff at your wrist',
    continuation: [
      'You rub the edge of a dry cuff between two fingers.',
      'The dish towel twists once around the handle of the spoon.',
      'You reach out to take it. They’ve already opened the drawer.',
      'One little clink, and the drawer slides shut.',
      'You tuck your hands up inside your sleeves and leave the sink behind.'
    ],
    messages: [
      'I was ready to roll up my sleeves.',
      'I already had a hand on my cuff.',
      'I saw the towel around that last spoon.',
      'I let them finish drying it.',
      'I like how soft my sleeves feel.',
      'I get to walk away from a clean sink.'
    ]
  },
  r2: {
    image: 'the folded corner over your toes',
    continuation: [
      'Under the blanket you give your warm toes a little wiggle.',
      'A cool heel brushes yours. You know where your extra corner came from.',
      'You lift the hem a little, making a tent.',
      'Two heels slide in beside yours. You let the hem fall.',
      'You find you can both fit under that one warm corner.'
    ],
    messages: [
      'I could feel the cool air on my toes.',
      'I felt the blanket move.',
      'I watched that corner come my way.',
      'I like that they noticed.',
      'I can curl my feet up closer.',
      'I’m warm all the way down to my toes.'
    ]
  },
  r3: {
    image: 'the three check marks on the list',
    continuation: [
      'Your finger follows the little upward stroke of the last check mark.',
      'You turn the list over. The other side is blank.',
      'The pen is still there on the counter.',
      'For once you know exactly what to put on the back.',
      'You write two words on the little list. Thank you.'
    ],
    messages: [
      'I recognize my writing on the list.',
      'I recognize theirs beside it.',
      'I count the check marks again.',
      'I can let the third one be the last.',
      'I feel my shoulders coming down.',
      'I’m grateful for every one of those little marks.'
    ]
  },
  r4: {
    image: 'the curve of the cup between your palms',
    continuation: [
      'Your thumbs meet just below the rim of the cup.',
      'A little steam settles on the tip of one thumb.',
      'You lift the cup toward your mouth and pause.',
      'For a breath or two, it feels good just to hold it there.',
      'By the time you take a sip, both hands are warm.'
    ],
    messages: [
      'I felt the handle go by.',
      'I liked the curve of the cup better.',
      'I wanted both palms against it.',
      'I can feel my fingers warming up.',
      'I have time to wait for the first sip.',
      'I get to hold this warmth in both hands.'
    ]
  },
  r5: {
    image: 'the corner of the turning page',
    continuation: [
      'The page settles. Your friend’s elbow rests against yours.',
      'You can see their finger moving down the margin.',
      'Halfway down it stops. A smile starts at one corner of their mouth.',
      'They tip the book your way so you can read the line too.',
      'For a little while you share a page, and your day can wait.'
    ],
    messages: [
      'I heard the paper rustle.',
      'I thought I might start telling them.',
      'I found I liked the quiet.',
      'I let another page go by.',
      'I’m welcome even when I’m quiet.',
      'I can sit beside you and leave my day untold.'
    ]
  },
  r7: {
    image: 'the butter bubbling around the garlic',
    continuation: [
      'You follow that smell right up to the stove.',
      'The garlic is just turning gold around the edges.',
      'A spoon comes your way. They’re waiting for your verdict.',
      'You taste it and close your eyes. They know what that means.',
      'Your only decision about dinner is whether to ask for another taste.'
    ],
    messages: [
      'I was halfway through planning dinner.',
      'I caught that first hint of garlic.',
      'I knew as soon as I smelled the butter.',
      'I love that they remembered my favorite.',
      'I can let them do the cooking tonight.',
      'I get to look forward to dinner again.'
    ]
  },
  r8: {
    image: 'the hollow your back makes in the pillow',
    continuation: [
      'The pillow gives a little more under your weight.',
      'You feel a fold in the fabric just under one shoulder.',
      'The hand that patted the pillow smooths the fold away.',
      'You lean back another inch, surprised there was room.',
      'The pillow holds the exact shape of the part of you that needed it.'
    ],
    messages: [
      'I felt the pillow slip in behind me.',
      'I remember that little pat.',
      'I was still holding myself up.',
      'I let my back sink in.',
      'I can rest a little more than I thought.',
      'I had a place to lean before I even asked.'
    ]
  },
  r9: {
    image: 'your two empty palms',
    continuation: [
      'Your fingers are still curled around two invisible handles.',
      'From a few steps away, you hear the bags touch down.',
      'One soft thud, then a little rustle as the second bag settles.',
      'Your fingers open with that last little sound.',
      'You bring your hands together, palm to palm, just because you can.'
    ],
    messages: [
      'I thought I could manage the other bag.',
      'I saw them coming back for it.',
      'I let the handle slip free.',
      'I felt the difference in both shoulders.',
      'I’d forgotten how light my hands could feel.',
      'I let someone carry the rest for me.'
    ]
  },
  j0: {
    image: 'the orange peeking out from under the fridge',
    continuation: [
      'You both get down on the floor to look under the fridge.',
      'There it is, a bright little crescent in the dark.',
      'You reach in with the handle of a wooden spoon and give it a nudge.',
      'You both make a little fence of hands along the bottom of the fridge.',
      'The orange comes rolling back out. This time you catch it together.'
    ],
    messages: [
      'I saw that flash of orange.',
      'I felt our shoulders bump.',
      'I heard us start laughing at the same time.',
      'I’m still smiling about where it went.',
      'I could stay down here laughing with you.',
      'I’m glad that orange got away from us.'
    ]
  },
  j1: {
    image: 'two pairs of socks on the kitchen floor',
    continuation: [
      'At the end of the turn, one of your socks keeps going.',
      'Your friend slides a foot after it, pointing a toe very grandly.',
      'You answer with an even grander point of your own.',
      'Now you’re both trying to bow without sliding away.',
      'You catch each other by the hands and glide into one more turn.'
    ],
    messages: [
      'I felt your hand find mine.',
      'I let my socks slide.',
      'I hardly had to lift a foot.',
      'I like how slowly we can turn.',
      'I’m smiling all the way around.',
      'I’d love another turn with you in the kitchen.'
    ]
  },
  j2: {
    image: 'the little green hat on your thumb',
    continuation: [
      'Your thumb bows back, a little too deeply.',
      'Its green hat falls off between the two of you.',
      'The other thumb gives the fallen hat a solemn little push.',
      'You settle it back in place, this time at a jaunty angle.',
      'Both thumbs rise for a second bow. You’re laughing too hard to keep the hats on.'
    ],
    messages: [
      'I put that tiny green hat on for fun.',
      'I looked up and saw yours.',
      'I never expected such a polite bow.',
      'I’m trying to keep my thumb very still.',
      'I love how seriously we take this.',
      'I’m delighted you put on a little hat too.'
    ]
  },
  j3: {
    image: 'the curve of the pear’s stem',
    continuation: [
      'Still laughing, you turn the pear a quarter turn.',
      'Their head follows the stem, just a fraction late.',
      'You turn it back. This time they’re ahead of you.',
      'You watch their face and move the pear to match.',
      'Pretty soon you can’t tell who’s leading, your friend or the pear.'
    ],
    messages: [
      'I liked that funny little stem.',
      'I wanted you to see it.',
      'I saw your head start to tilt.',
      'I tried so hard to keep a straight face.',
      'I’m still laughing at the angle you found.',
      'I love that we both saw the joke in a pear.'
    ]
  },
  j4: {
    image: 'the drop of peach juice on your wrist',
    continuation: [
      'That one drop gives you the first taste of the peach.',
      'You look at the two halves, their centers stained a deep pink.',
      'You offer one half to the hand reaching toward you.',
      'A second little trail of juice starts down a second wrist.',
      'You take a bite of the first peach and taste a whole summer in it.'
    ],
    messages: [
      'I felt the peach give way.',
      'I could smell it on my fingers.',
      'I felt that cool drop start to run.',
      'I caught it at my wrist.',
      'I’d forgotten how sweet the first one is.',
      'I got my first taste of summer.'
    ]
  },
  j5: {
    image: 'two fists poised for the first tap',
    continuation: [
      'Your fingers finish the flick at exactly the same instant.',
      'Your friend offers the fist again, this time in slow motion.',
      'Two very stately taps. The slowest twist in the world.',
      'You both try to slow down the flick and burst out laughing.',
      'You do the handshake once more at full speed. Your hands know the way.'
    ],
    messages: [
      'I knew that fist was an invitation.',
      'I remembered the first two taps.',
      'I could feel the twist coming.',
      'I knew when to flick my fingers.',
      'I love that we still have the same timing.',
      'I still know our secret handshake by heart.'
    ]
  },
  j6: {
    image: 'two upside-down faces in a spoon',
    continuation: [
      'You tilt the spoon and your two foreheads grow enormous.',
      'Your friend raises one eyebrow. It takes up half the spoon.',
      'You turn the spoon over to see what the other side will do.',
      'There you are, right side up and very small.',
      'You put the spoon down. Your cheeks are still touching.'
    ],
    messages: [
      'I caught my face in the spoon.',
      'I saw yours squeeze in.',
      'I felt your cheek against mine.',
      'I watched our smiles get wider.',
      'I love how close we had to get.',
      'I’m glad there was room for two in that spoon.'
    ]
  },
  j7: {
    image: 'the bubble balanced on your nose',
    continuation: [
      'You go cross-eyed trying to see the bubble.',
      'Your friend points to a tiny rainbow traveling around it.',
      'You wrinkle your nose. The rainbow wobbles.',
      'One cool little pop, right on the tip.',
      'You both let out all that air in one long, ridiculous laugh.'
    ],
    messages: [
      'I watched that one bubble rise.',
      'I puffed up my cheeks.',
      'I thought I could steer it.',
      'I felt it land on my nose.',
      'I can hardly keep my face still.',
      'I love that it landed right on my nose.'
    ]
  },
  j8: {
    image: 'four fingertips on the tabletop',
    continuation: [
      'Two fingertips tap out a rhythm. Yours answer it.',
      'Your friend’s fingers spin around a little knot in the wood.',
      'Your fingers take the same turn, with an extra hop at the end.',
      'The other pair tries the hop. All four fingertips land together.',
      'The dance ends with four fingertips lined up for a tiny bow.'
    ],
    messages: [
      'I saw two fingers coming my way.',
      'I sent mine out to meet them.',
      'I felt the beat through the table.',
      'I liked the way our fingers moved together.',
      'I’m smiling down at our hands.',
      'I got to dance with you without leaving my chair.'
    ]
  },
  j9: {
    image: 'the little cracks in the bread crust',
    continuation: [
      'They hold the other half of the loaf up to your ear.',
      'For a moment you feel only the heat against your cheek.',
      'Then you hear it. A tiny snap, followed by three quick ticks.',
      'You trade halves to see if they sound the same.',
      'By the time you bite into the bread, you’re both listening to the crunch.'
    ],
    messages: [
      'I felt the warm loaf come apart.',
      'I saw you lean in to listen.',
      'I got quiet enough to hear it too.',
      'I’d never listened so closely to a crust.',
      'I like sharing this tiny sound.',
      'I’m glad we stopped to listen to the bread.'
    ]
  },
  b1: {
    image: 'the little patch of sky on your chair',
    continuation: [
      'You pick up the piece and find a wisp of white along one edge.',
      'There’s the rest of the cloud, just above a little square of bare table.',
      'You turn the piece until the two wisps meet.',
      'A hand steadies the puzzle while you press down with your thumb.',
      'With one small click from you, the sky is whole.'
    ],
    messages: [
      'I found a bit of sky on my chair.',
      'I knew just where it went.',
      'I saw how close you were to finishing.',
      'You saved me the best part.',
      'I get to be the one who finishes it.',
      'I love that you left the last piece for me.'
    ]
  },
  b2: {
    image: 'the smile waiting around the doorway',
    continuation: [
      'You call back with the very same lilt in your voice.',
      'A little laugh comes through the doorway.',
      'Then your nickname again, the last sound stretched out twice as long.',
      'You’re still answering when you round the corner.',
      'There’s the smile you heard. And there’s one just like it on your face.'
    ],
    messages: [
      'I know that voice.',
      'I know that little lift at the end.',
      'I can hear you smiling.',
      'I’m smiling now too.',
      'I like having a name that’s just ours.',
      'I love who I am when you call me that.'
    ]
  },
  b3: {
    image: 'the dip in the couch cushion',
    continuation: [
      'As the cushion dips, two shoulders tip gently toward yours.',
      'Somebody starts to scoot a little farther down.',
      'You give their arm a soft squeeze. Right there is good.',
      'They settle back against you with a sigh.',
      'You let your shoulders rest against theirs, one on either side.'
    ],
    messages: [
      'I thought every spot was taken.',
      'I saw all three of you move.',
      'I didn’t even have to ask.',
      'I felt the cushion give under me.',
      'I like sitting this close.',
      'There’s room for me right in the middle.'
    ]
  },
  b5: {
    image: 'the picture reflected in their glasses',
    continuation: [
      'You see the picture twice more, once in each lens.',
      'Their finger hovers over one tiny part of it.',
      'You spread two fingers on the screen to bring that part closer.',
      'They ask how you did it. You turn a little more toward them.',
      'You get to tell them about the part you hoped someone would notice.'
    ],
    messages: [
      'I was glad you asked.',
      'I wanted to show you what I made.',
      'I saw you put your glasses on.',
      'I liked how close you came.',
      'I have so much I want to tell you.',
      'It feels good to have you look so closely at my work.'
    ]
  },
  b6: {
    image: 'the blue handle turned to the left',
    continuation: [
      'Your left hand slips through the handle in one easy motion.',
      'Across the table, their hand curls around a mug of their own.',
      'Their handle points the other way.',
      'You lift the two mugs at once, like mirror images.',
      'You smile over the blue rim at the person who turned the handle.'
    ],
    messages: [
      'I watched the blue mug slide toward me.',
      'I saw which way the handle faced.',
      'My hand went straight to it.',
      'I wonder when you noticed.',
      'I like that you remember little things.',
      'I feel known down to the way I hold my mug.'
    ]
  },
  b7: {
    image: 'the hollows inside your old slippers',
    continuation: [
      'You press your toes into the lining, worn smooth in five little spots.',
      'You take a step. One slipper gives its familiar soft squeak.',
      'From around the corner, somebody calls your name.',
      'You take another step just to hear it again.',
      'Even in your slippers, they know your footsteps.'
    ],
    messages: [
      'I spotted my pair by the door.',
      'I could pick them out anywhere.',
      'My heels went right into those hollows.',
      'I know every soft spot in the lining.',
      'I like seeing my pair beside yours.',
      'My feet know I’m home.'
    ]
  },
  b8: {
    image: 'the little lines of hair on the drawing',
    continuation: [
      'You touch your hair in the very spot where a line sticks straight up.',
      'Sure enough, there’s a little tuft under your fingers.',
      'You smooth it down and check your reflection in the fridge handle.',
      'Up it comes again. You leave it there.',
      'You grin at the little figure with your hair, holding on tight to the other two.'
    ],
    messages: [
      'I found myself in the picture.',
      'I knew it was me by the hair.',
      'I like that you got it just right.',
      'I followed the lines down to our hands.',
      'I’m right there with you.',
      'I love seeing us holding hands on the fridge.'
    ]
  },
  b9: {
    image: 'the sleepy sweep of a tail under the table',
    continuation: [
      'You tap the floor twice with the toe of your sock.',
      'One ear lifts. His eyes stay closed.',
      'Two more thumps come back, a little closer together.',
      'You slide your foot over until the tip of his tail brushes it.',
      'You keep each other company under the table until he drifts off.'
    ],
    messages: [
      'I heard you down there.',
      'I knew that little thump.',
      'I saw just the tip of your tail move.',
      'I’m glad you know I’m here.',
      'I’m happy to sit with you.',
      'That sleepy little wag was for me.'
    ]
  }
}
