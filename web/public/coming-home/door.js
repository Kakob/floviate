// One exchange per 14-second slot, companion first. Captions follow the edited voices.
const doorStory={
  june:[
    {"title":"The offer","tracks":[["door/june0",1.05,0.81],["door/sam0",3.28,0.81]],"lines":[[1.22,"“Can I take a bag?”"],[3.45,"“Oh, I got it.”"]]},
    {"title":"The heavy one","tracks":[["door/june1",1.05,0.81],["door/sam1",4.61,0.81]],"lines":[[1.22,"“I know. Can I take one anyway?”"],[4.78,"“The heavy one?”"]]},
    {"title":"Tangled fingers","tracks":[["door/june2",1.05,0.81],["door/sam2",3.0,0.81]],"lines":[[1.22,"“That’s the one.”"],[3.17,"“Here. Wait, our fingers are tangled.”"]]},
    {"title":"I thought I had","tracks":[["door/june3",1.05,0.81],["door/sam3",4.54,0.81]],"lines":[[1.22,"“You’ll have to let go first.”"],[4.71,"“I thought I had.”"]]},
    {"title":"The handle","tracks":[["door/june4",1.05,0.81],["door/sam4",4.67,0.81]],"lines":[[1.22,"“There. How does that feel?”"],[4.84,"“I can still feel the handle.”"]]},
    {"title":"I’ll let you","tracks":[["door/june5",1.05,0.81],["door/sam5",4.14,0.81]],"lines":[[1.22,"“Hey. I got it.”"],[4.31,"“Okay. I’ll let you. Thank you.”"]]}
  ],
  alex:[
    {"title":"The offer","tracks":[["door/alex0",1.05,0.81],["door/sam0",4.1,0.81]],"lines":[[1.22,"“Can I take a bag?”"],[4.27,"“Oh, I got it.”"]]},
    {"title":"The heavy one","tracks":[["door/alex1",1.05,0.81],["door/sam1",5.26,0.81]],"lines":[[1.22,"“I know. Can I take one anyway?”"],[5.43,"“The heavy one?”"]]},
    {"title":"Tangled fingers","tracks":[["door/alex2",1.05,0.81],["door/sam2",3.66,0.81]],"lines":[[1.22,"“That’s the one.”"],[3.83,"“Here. Wait, our fingers are tangled.”"]]},
    {"title":"I thought I had","tracks":[["door/alex3",1.05,0.81],["door/sam3",5.22,0.81]],"lines":[[1.22,"“You’ll have to let go first.”"],[5.39,"“I thought I had.”"]]},
    {"title":"The handle","tracks":[["door/alex4",1.05,0.81],["door/sam4",4.76,0.81]],"lines":[[1.22,"“There. How does that feel?”"],[4.93,"“I can still feel the handle.”"]]},
    {"title":"I’ll let you","tracks":[["door/alex5",1.05,0.81],["door/sam5",3.96,0.81]],"lines":[[1.22,"“Hey. I got it.”"],[4.13,"“Okay. I’ll let you. Thank you.”"]]}
  ],
  wren:[
    {"title":"The offer","tracks":[["door/wren0",1.05,0.84],["door/sam0",3.73,0.73]],"lines":[[1.22,"“Can I take a bag?”"],[3.9,"“Oh, I got it.”"]]},
    {"title":"The heavy one","tracks":[["door/wren1",1.05,0.84],["door/sam1",4.54,0.73]],"lines":[[1.22,"“I know. Can I take one anyway?”"],[4.71,"“The heavy one?”"]]},
    {"title":"Tangled fingers","tracks":[["door/wren2",1.05,0.84],["door/sam2",3.08,0.73]],"lines":[[1.22,"“That’s the one.”"],[3.25,"“Here. Wait, our fingers are tangled.”"]]},
    {"title":"I thought I had","tracks":[["door/wren3",1.05,0.91],["door/sam3",4.57,0.73]],"lines":[[1.22,"“You’ll have to let go first.”"],[4.74,"“I thought I had.”"]]},
    {"title":"The handle","tracks":[["door/wren4",1.05,0.84],["door/sam4",4.35,0.73]],"lines":[[1.22,"“There. How does that feel?”"],[4.52,"“I can still feel the handle.”"]]},
    {"title":"I’ll let you","tracks":[["door/wren5",1.05,0.91],["door/sam5",3.54,0.73]],"lines":[[1.22,"“Hey. I got it.”"],[3.71,"“Okay. I’ll let you. Thank you.”"]]}
  ]
};

// The two other door scenes share Sam’s answers across casts.
const storyTalk={
  b4:{
    alex:[
      {"title":"An offer to trade","tracks":[["storytalk/alex0",1.05,0.81],["storytalk/sam0",4.29,0.81]],"lines":[[1.18,"“Trade you for that bag?”"],[4.42,"“I got it. For what?”"]]},
      {"title":"Something sweet","tracks":[["storytalk/alex1",1.05,0.81],["storytalk/sam1",5.52,0.81]],"lines":[[1.18,"“Want a hand free for something sweet?”"],[5.65,"“Is that chocolate?”"]]},
      {"title":"From the street","tracks":[["storytalk/alex2",1.05,0.81],["storytalk/sam2",4.65,0.81]],"lines":[[1.18,"“You can smell it from here?”"],[4.78,"“From halfway down the street.”"]]},
      {"title":"In a hurry","tracks":[["storytalk/alex3",1.05,0.81],["storytalk/sam3",4.26,0.81]],"lines":[[1.18,"“And you still walked?”"],[4.39,"“I may have hurried.”"]]},
      {"title":"A slipping bag","tracks":[["storytalk/alex4",1.05,0.81],["storytalk/sam4",4.7,0.81]],"lines":[[1.18,"“Careful, the bag’s slipping.”"],[4.83,"“Here. Take the heavy one.”"]]},
      {"title":"A taste","tracks":[["storytalk/alex5",1.05,0.81],["storytalk/sam5",4.27,0.81]],"lines":[[1.18,"“I’ll take it. Come taste.”"],[4.4,"“Oh, yes please.”"]]}
    ],
    june:[
      {"title":"An offer to trade","tracks":[["storytalk/june0",1.05,0.81],["storytalk/sam0",4.28,0.81]],"lines":[[1.18,"“Trade you for that bag?”"],[4.41,"“I got it. For what?”"]]},
      {"title":"Something sweet","tracks":[["storytalk/june1",1.05,0.81],["storytalk/sam1",5.46,0.81]],"lines":[[1.18,"“Want a hand free for something sweet?”"],[5.59,"“Is that chocolate?”"]]},
      {"title":"From the street","tracks":[["storytalk/june2",1.05,0.81],["storytalk/sam2",4.75,0.81]],"lines":[[1.18,"“You can smell it from here?”"],[4.88,"“From halfway down the street.”"]]},
      {"title":"In a hurry","tracks":[["storytalk/june3",1.05,0.81],["storytalk/sam3",4.3,0.81]],"lines":[[1.18,"“And you still walked?”"],[4.43,"“I may have hurried.”"]]},
      {"title":"A slipping bag","tracks":[["storytalk/june4",1.05,0.81],["storytalk/sam4",4.68,0.81]],"lines":[[1.18,"“Careful, the bag’s slipping.”"],[4.81,"“Here. Take the heavy one.”"]]},
      {"title":"A taste","tracks":[["storytalk/june5",1.05,0.81],["storytalk/sam5",4.27,0.81]],"lines":[[1.18,"“I’ll take it. Come taste.”"],[4.4,"“Oh, yes please.”"]]}
    ],
    wren:[
      {"title":"An offer to trade","tracks":[["storytalk/wren0",1.05,0.88],["storytalk/sam0",4.24,0.73]],"lines":[[1.18,"“Trade you for that bag?”"],[4.37,"“I got it. For what?”"]]},
      {"title":"Something sweet","tracks":[["storytalk/wren1",1.05,0.88],["storytalk/sam1",5.52,0.73]],"lines":[[1.18,"“Want a hand free for something sweet?”"],[5.65,"“Is that chocolate?”"]]},
      {"title":"From the street","tracks":[["storytalk/wren2",1.05,0.88],["storytalk/sam2",4.7,0.73]],"lines":[[1.18,"“You can smell it from here?”"],[4.83,"“From halfway down the street.”"]]},
      {"title":"In a hurry","tracks":[["storytalk/wren3",1.05,0.88],["storytalk/sam3",4.41,0.73]],"lines":[[1.18,"“And you still walked?”"],[4.54,"“I may have hurried.”"]]},
      {"title":"A slipping bag","tracks":[["storytalk/wren4",1.05,0.88],["storytalk/sam4",4.73,0.73]],"lines":[[1.18,"“Careful, the bag’s slipping.”"],[4.86,"“Here. Take the heavy one.”"]]},
      {"title":"A taste","tracks":[["storytalk/wren5",1.05,0.88],["storytalk/sam5",4.26,0.73]],"lines":[[1.18,"“I’ll take it. Come taste.”"],[4.39,"“Oh, yes please.”"]]}
    ]
  },
  b0:{
    alex:[
      {"title":"Just in time","tracks":[["storytalk/alex6",1.05,0.81],["storytalk/sam6",4.21,0.81]],"lines":[[1.18,"“Let me take that bag.”"],[4.34,"“I got it. Am I late?”"]]},
      {"title":"A question at the door","tracks":[["storytalk/alex7",1.05,0.81],["storytalk/sam7",4.87,0.81]],"lines":[[1.18,"“Want me to carry it in?”"],[5.0,"“What did I miss?”"]]},
      {"title":"A hint","tracks":[["storytalk/alex8",1.05,0.81],["storytalk/sam8",4.55,0.81]],"lines":[[1.18,"“Just the start of a story.”"],[4.68,"“Which one?”"]]},
      {"title":"The first line","tracks":[["storytalk/alex9",1.05,0.81],["storytalk/sam9",5.56,0.81]],"lines":[[1.18,"“It starts on a train, in the snow.”"],[5.69,"“Let me come in closer.”"]]},
      {"title":"Leaning in","tracks":[["storytalk/alex10",1.05,0.81],["storytalk/sam10",4.15,0.81]],"lines":[[1.18,"“Can you hear them?”"],[4.28,"“Here, take this a second.”"]]},
      {"title":"A place inside","tracks":[["storytalk/alex11",1.05,0.81],["storytalk/sam11",4.28,0.81]],"lines":[[1.18,"“I’ve got the bag. Come on in.”"],[4.41,"“Thanks. Save me a seat?”"]]}
    ],
    june:[
      {"title":"Just in time","tracks":[["storytalk/june6",1.05,0.81],["storytalk/sam6",4.27,0.81]],"lines":[[1.18,"“Let me take that bag.”"],[4.4,"“I got it. Am I late?”"]]},
      {"title":"A question at the door","tracks":[["storytalk/june7",1.05,0.81],["storytalk/sam7",4.9,0.81]],"lines":[[1.18,"“Want me to carry it in?”"],[5.03,"“What did I miss?”"]]},
      {"title":"A hint","tracks":[["storytalk/june8",1.05,0.81],["storytalk/sam8",4.61,0.81]],"lines":[[1.18,"“Just the start of a story.”"],[4.74,"“Which one?”"]]},
      {"title":"The first line","tracks":[["storytalk/june9",1.05,0.81],["storytalk/sam9",5.61,0.81]],"lines":[[1.18,"“It starts on a train, in the snow.”"],[5.74,"“Let me come in closer.”"]]},
      {"title":"Leaning in","tracks":[["storytalk/june10",1.05,0.81],["storytalk/sam10",4.15,0.81]],"lines":[[1.18,"“Can you hear them?”"],[4.28,"“Here, take this a second.”"]]},
      {"title":"A place inside","tracks":[["storytalk/june11",1.05,0.81],["storytalk/sam11",4.28,0.81]],"lines":[[1.18,"“I’ve got the bag. Come on in.”"],[4.41,"“Thanks. Save me a seat?”"]]}
    ],
    wren:[
      {"title":"Just in time","tracks":[["storytalk/wren6",1.05,0.88],["storytalk/sam6",4.29,0.73]],"lines":[[1.18,"“Let me take that bag.”"],[4.42,"“I got it. Am I late?”"]]},
      {"title":"A question at the door","tracks":[["storytalk/wren7",1.05,0.88],["storytalk/sam7",4.95,0.73]],"lines":[[1.18,"“Want me to carry it in?”"],[5.08,"“What did I miss?”"]]},
      {"title":"A hint","tracks":[["storytalk/wren8",1.05,0.88],["storytalk/sam8",4.44,0.73]],"lines":[[1.18,"“Just the start of a story.”"],[4.57,"“Which one?”"]]},
      {"title":"The first line","tracks":[["storytalk/wren9",1.05,0.88],["storytalk/sam9",5.5,0.73]],"lines":[[1.18,"“It starts on a train, in the snow.”"],[5.63,"“Let me come in closer.”"]]},
      {"title":"Leaning in","tracks":[["storytalk/wren10",1.05,0.88],["storytalk/sam10",4.11,0.73]],"lines":[[1.18,"“Can you hear them?”"],[4.24,"“Here, take this a second.”"]]},
      {"title":"A place inside","tracks":[["storytalk/wren11",1.05,0.88],["storytalk/sam11",4.27,0.73]],"lines":[[1.18,"“I’ve got the bag. Come on in.”"],[4.4,"“Thanks. Save me a seat?”"]]}
    ]
  }
};
