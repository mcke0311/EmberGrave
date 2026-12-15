/* Character acting. Angles are XYZ radians in local bone space. Each key is
   [time, pelvis rise, deltas from guard]. The simulation maps .40 to its event.
   The extra breakdowns on either side of contact keep the hand moving through
   the beat. The last death key doubles as a stable held pose. */
export const CLASS_ANIMATIONS = {
  vanguard: {
    name:'The standard bearer',
    description:'A braced left shoulder leads a measured march. A high cut rolls into a low guard.',
    stride:.46, knee:.74, crouch:.49, sway:.021, breath:.024, cloth:.08,
    stance:{
      Hips:[.01,-.17,-.02], Spine:[.048,-.05,.025], Chest:[-.035,-.10,-.015],
      Neck:[.035,.11,0], Head:[-.042,.18,.018],
      UpperArmL:[-.21,-.14,.20], ForearmL:[-.8,-.21,-.22], HandL:[-.05,-.22,.06],
      UpperArmR:[.13,.05,-.22], ForearmR:[-1.15,.15,.055], HandR:[-.03,.08,-.105]
    },
    attack:[
      [.12,-.044,{Chest:[.02,-.24,.04],UpperArmR:[-.43,-.27,-.18],ForearmR:[-.31,0,.07],UpperArmL:[-.2,-.14,.14]}],
      [.241,-.027,{Spine:[-.047,-.12,.035],Chest:[-.07,-.32,.075],UpperArmR:[-1.5,-.51,-.22],ForearmR:[-.57,.16,.1],HandR:[.05,.22,.16],UpperArmL:[-.42,-.15,.16]}],
      [.315,.001,{Spine:[0,.04,.03],Chest:[-.045,-.16,.047],UpperArmR:[-1.8,-.32,-.14],ForearmR:[.06,0,.04],UpperArmL:[-.23,-.08,.15]}],
      [.40,-.056,{Spine:[.12,.13,0],Chest:[.063,.32,-.083],UpperArmR:[-1.54,.035,.1],ForearmR:[.89,0,.02],UpperArmL:[.16,.12,.21]}],
      [.54,-.085,{Spine:[.16,.15,-.045],Chest:[.073,.64,-.102],UpperArmR:[-.99,.28,.24],ForearmR:[.64,0,.15],HandR:[.15,-.13,.16],UpperArmL:[.4,.19,.14]}],
      [.73,-.036,{Spine:[.073,0,-.012],Chest:[.045,.31,-.06],UpperArmR:[-.55,.13,.13],ForearmR:[.18,0,.13],UpperArmL:[.13,.16,.06]}],
      [.9,.003,{Chest:[0,.016,0],UpperArmR:[-.08,0,-.043],ForearmR:[-.11,0,.04]}]
    ],
    cast:[
      [.19,-.082,{Spine:[.12,.09,0],Chest:[.09,.22,-.08],UpperArmL:[-.31,.04,.11],ForearmL:[-1.14,0,-.29],HandL:[.16,.34,.28],Head:[.18,0,0]}],
      [.32,-.018,{Chest:[-.085,-.09,.05],UpperArmL:[-1.02,0,.24],ForearmL:[-.79,0,-.12],UpperArmR:[.06,0,-.24]}],
      [.40,.024,{Spine:[-.085,0,.04],Chest:[-.1,-.24,.07],UpperArmL:[-1.91,0,.24],ForearmL:[.45,.12,.05],HandL:[.13,.2,-.21],Head:[-.12,.14,0],UpperArmR:[.22,0,-.34]}],
      [.57,.012,{Spine:[-.04,0,.04],Chest:[0,-.19,.05],UpperArmL:[-1.81,0,.35],ForearmL:[.56,0,.08],HandL:[.24,.12,-.2],UpperArmR:[.13,0,-.23]}],
      [.78,-.047,{Spine:[.035,0,0],UpperArmL:[-.75,.1,.3],ForearmL:[.23,0,.07],UpperArmR:[-.13,0,-.1]}]
    ],
    hit:[
      [.135,-.079,{Hips:[-.046,0,0],Spine:[-.17,0,.06],Chest:[-.1,-.21,.06],Head:[-.13,.22,-.02],UpperArmL:[-.76,0,.22],ForearmL:[-.54,0,-.15],UpperArmR:[.12,0,-.31]}],
      [.29,-.105,{Spine:[-.108,.04,.035],Chest:[.046,-.16,.04],Head:[.1,.14,0],UpperArmL:[-.66,.09,.11],ForearmL:[-.66,0,-.2],UpperArmR:[.22,0,-.22]}],
      [.56,-.045,{Spine:[.104,.062,-.04],Chest:[.085,.08,0],Head:[.055,0,0],UpperArmL:[-.31,.11,.05],ForearmR:[-.22,0,0]}],
      [.79,.004,{Chest:[-.025,.035,0],UpperArmL:[-.08,0,0]}]
    ],
    death:[
      [.14,-.064,{Spine:[-.15,.11,0],Chest:[-.12,.24,0],Head:[-.22,-.14,.07],UpperArmL:[-.6,0,.27],UpperArmR:[-.37,0,-.32],ThighL:[-.42,0,0],ShinL:[.56,0,0]}],
      [.38,-.35,{Hips:[-.19,.11,.14],Spine:[.24,0,.11],Chest:[.12,.13,0],Head:[.31,-.12,.11],ThighL:[-.99,0,.08],ShinL:[1.14,0,0],ThighR:[-.26,0,0],ShinR:[1.16,0,0],UpperArmR:[.23,0,-.15],ForearmR:[.65,0,0]}],
      [.58,-.48,{Hips:[-.75,.22,.24],Spine:[.13,0,.07],Head:[.24,0,.06],ThighL:[-.55,0,.08],ShinL:[.53,0,0],ThighR:[.02,0,0],ShinR:[.65,0,0],UpperArmL:[-.28,0,.31],UpperArmR:[.04,0,-.36],ForearmR:[.78,0,.05]}],
      [.79,-.7,{Hips:[-1.58,.23,.14],Spine:[.046,0,0],Chest:[.015,.12,0],Head:[.16,.13,-.04],UpperArmL:[.29,.08,.77],UpperArmR:[-.1,0,-.72],ForearmL:[.4,0,.13],ForearmR:[.73,0,.12],ThighL:[.15,0,.18],ShinL:[-.33,0,0],ThighR:[-.21,0,-.08],ShinR:[.18,0,0]}],
      [1,-.69,{Hips:[-1.53,.23,.12],Spine:[.065,0,0],Chest:[.03,.11,0],Head:[.15,.3,0],UpperArmL:[.28,.08,.69],UpperArmR:[-.14,0,-.65],ForearmL:[.31,0,.09],ForearmR:[.62,0,.07],ThighL:[.17,0,.16],ShinL:[-.35,0,0],ThighR:[-.26,0,-.08],ShinR:[.29,0,0]}]
    ]
  },
  emberwitch: {
    name:'Phoenix dance',
    description:'Poised on the back foot, she circles a spark in her palm and unfurls both arms.',
    stride:.37, knee:.84, crouch:.32, sway:.028, breath:.033, cloth:.19,
    stance:{
      Hips:[-.025,-.21,.057], Spine:[.012,.17,-.045], Chest:[-.026,-.16,-.03],
      Neck:[.038,.08,.013], Head:[-.026,.124,.037],
      UpperArmL:[.06,-.14,.42], ForearmL:[-1.64,.07,-.36], HandL:[.07,-.82,.29],
      UpperArmR:[.015,.11,-.23], ForearmR:[-.65,-.1,.11], HandR:[-.07,.16,-.21]
    },
    attack:[
      [.135,-.015,{Spine:[.04,.09,-.02],Chest:[.07,.26,-.13],UpperArmR:[-.12,-.15,-.4],ForearmR:[-.45,0,0],UpperArmL:[.18,0,.21]}],
      [.23,.005,{Spine:[-.042,.12,.08],Chest:[-.05,-.08,.16],UpperArmR:[-.76,-.04,-.6],ForearmR:[-.83,.17,.22],HandR:[-.21,.15,.15],UpperArmL:[-.53,0,.28]}],
      [.34,-.018,{Spine:[.05,.13,.08],Chest:[-.03,.17,.08],UpperArmR:[-1.17,.13,-.26],ForearmR:[.05,.1,.13],UpperArmL:[-.04,.21,.52],ForearmL:[.36,0,.14]}],
      [.4,-.055,{Spine:[.088,.18,0],Chest:[.046,.32,-.035],UpperArmR:[-1.39,-.05,.07],ForearmR:[.35,0,.15],HandR:[-.07,.19,.23],UpperArmL:[.23,.24,.56],ForearmL:[.63,0,.22]}],
      [.58,-.042,{Spine:[.072,.12,-.07],Chest:[.036,.39,-.09],UpperArmR:[-1.19,.19,.13],ForearmR:[.09,.15,.22],HandR:[.15,.19,.26],UpperArmL:[.32,.16,.43],ForearmL:[.62,0,.12]}],
      [.82,.012,{Spine:[-.03,.08,-.04],Chest:[-.05,.22,-.052],UpperArmR:[-.24,.02,-.22],ForearmR:[-.27,.08,.19],UpperArmL:[.18,0,.27],ForearmL:[.17,0,.12]}]
    ],
    cast:[
      [.125,-.054,{Spine:[.094,.07,-.11],Chest:[.07,.13,-.08],Head:[.18,.095,.056],UpperArmL:[-.46,-.22,-.27],ForearmL:[.35,0,-.24],UpperArmR:[-.25,.29,.05],ForearmR:[-.59,0,.29]}],
      [.225,-.08,{Spine:[.108,-.11,-.03],Chest:[-.079,-.19,.083],Head:[.19,.22,.12],UpperArmL:[-.78,-.27,-.31],ForearmL:[.17,0,-.16],HandL:[-.26,.49,.18],UpperArmR:[-.74,.18,.09],ForearmR:[-.47,0,.18]}],
      [.327,.012,{Spine:[-.047,-.12,.042],Chest:[-.074,0,.07],Head:[-.1,.02,0],UpperArmL:[-1.48,.045,.21],ForearmL:[.61,.13,.14],UpperArmR:[-1.24,-.17,-.11],ForearmR:[-.3,0,-.07]}],
      [.4,.038,{Spine:[-.108,-.08,.11],Chest:[-.116,.14,-.03],Head:[-.134,-.17,-.1],UpperArmL:[-1.92,.1,.56],ForearmL:[1.28,.19,.23],HandL:[.2,.91,-.26],UpperArmR:[-1.49,-.24,-.55],ForearmR:[.31,0,-.09]}],
      [.57,.02,{Spine:[-.11,.12,.082],Chest:[-.07,.23,-.08],Head:[-.06,-.14,-.06],UpperArmL:[-1.24,.21,.95],ForearmL:[1.14,.15,.21],HandL:[.29,.42,-.29],UpperArmR:[-1,-.32,-.93],ForearmR:[.21,-.2,-.1]}],
      [.81,-.027,{Spine:[.04,.09,0],Chest:[.03,.17,-.02],UpperArmL:[-.27,0,.5],ForearmL:[.45,0,.09],HandL:[.22,.12,-.18],UpperArmR:[-.26,-.085,-.37],ForearmR:[.05,-.02,0]}]
    ],
    hit:[
      [.14,-.062,{Hips:[-.038,-.12,.06],Spine:[-.19,0,.19],Chest:[-.14,.15,.1],Head:[-.18,-.23,-.18],UpperArmL:[-.46,.18,.33],ForearmL:[.57,0,.33],UpperArmR:[-.19,0,-.57]}],
      [.34,-.107,{Spine:[-.05,0,.15],Chest:[-.06,.21,.13],Head:[.09,-.22,-.14],UpperArmL:[-.27,.12,.22],ForearmL:[.63,0,.17],UpperArmR:[.05,0,-.49]}],
      [.61,-.062,{Spine:[.1,0,-.08],Chest:[.046,.16,0],Head:[.19,-.16,0],UpperArmL:[-.12,-.27,-.14],ForearmL:[.15,0,-.18],UpperArmR:[.12,0,-.17]}],
      [.84,.005,{Spine:[-.024,.05,-.036],Head:[.02,-.03,0],UpperArmL:[.02,0,.06]}]
    ],
    death:[
      [.2,-.064,{Hips:[-.04,.11,.14],Spine:[-.13,.12,.16],Chest:[-.069,.19,.12],Head:[-.18,-.12,.2],UpperArmL:[-.8,0,.34],UpperArmR:[-.2,0,-.46],ThighL:[-.36,0,0],ShinL:[.64,0,0]}],
      [.444,-.35,{Hips:[-.17,.23,.42],Spine:[.15,.13,.19],Chest:[.045,.25,.12],Head:[.14,-.19,.1],UpperArmL:[-.52,.16,.54],UpperArmR:[.23,0,.07],ThighL:[-1,0,.1],ShinL:[1.26,0,0],ThighR:[-.25,0,-.13],ShinR:[1.12,0,0]}],
      [.62,-.51,{Hips:[-.21,.29,.91],Spine:[.19,.11,.14],Chest:[.064,.19,.07],Head:[.29,-.24,.09],UpperArmL:[-.21,-.1,.17],ForearmL:[.45,0,-.19],UpperArmR:[.17,0,.54],ThighL:[-.84,0,.12],ShinL:[1.1,0,0],ThighR:[-.47,0,-.08],ShinR:[.86,0,0]}],
      [.83,-.71,{Hips:[-.32,.4,1.51],Spine:[.16,.15,.02],Chest:[.03,.12,0],Head:[.34,-.34,.12],UpperArmL:[-.41,-.11,-.19],ForearmL:[.82,0,-.29],UpperArmR:[.02,0,.91],ForearmR:[.38,0,.13],ThighL:[-.83,0,.06],ShinL:[.94,0,0],ThighR:[-.11,0,-.04],ShinR:[.3,0,0]}],
      [1,-.7,{Hips:[-.31,.39,1.46],Spine:[.14,.12,.02],Chest:[.03,.12,0],Head:[.29,-.33,.05],UpperArmL:[-.38,-.1,-.22],ForearmL:[.74,0,-.23],UpperArmR:[.04,0,.87],ForearmR:[.26,0,.12],ThighL:[-.82,0,.07],ShinL:[.91,0,0],ThighR:[-.18,0,-.04],ShinR:[.37,0,0]}]
    ]
  },
  gravebinder: {
    name:'The summoning',
    description:'A shuffling gait, a cocked head and a crooked hand pulling unseen threads.',
    stride:.32, knee:.52, crouch:.51, sway:.026, breath:.031, cloth:.15,
    stance:{
      Hips:[.015,.12,-.035], Spine:[.144,-.07,.035], Chest:[.063,-.27,.058],
      Neck:[.075,.115,-.05], Head:[-.24,.12,-.108],
      UpperArmL:[-.28,-.2,.38], ForearmL:[-1.94,.13,-.29], HandL:[.4,-.54,.14],
      UpperArmR:[.145,.08,-.22], ForearmR:[-.53,.11,.11], HandR:[.04,.12,-.14]
    },
    attack:[
      [.16,-.056,{Spine:[.099,0,.054],Chest:[.045,-.18,.09],UpperArmR:[-.24,-.13,-.36],ForearmR:[-.4,0,-.02],Head:[.17,.09,-.09],HandL:[-.26,.21,.19]}],
      [.259,-.037,{Spine:[.034,0,.037],Chest:[-.113,-.27,.07],UpperArmR:[-.61,-.28,-.45],ForearmR:[-1.25,.26,.29],Head:[.08,.15,-.04],UpperArmL:[.19,.13,.16],ForearmL:[.56,0,.12]}],
      [.4,-.071,{Spine:[.094,.13,-.066],Chest:[.035,.27,-.06],UpperArmR:[-1.72,.01,.08],ForearmR:[.19,.1,.08],UpperArmL:[.35,.07,.17],ForearmL:[.64,.09,.34],Head:[-.04,-.08,.085]}],
      [.545,-.082,{Spine:[.118,.14,-.04],Chest:[.044,.38,-.1],UpperArmR:[-1.62,.11,.19],ForearmR:[.14,0,.08],UpperArmL:[-.23,-.07,-.08],ForearmL:[.53,.08,.03],HandL:[.18,.12,-.08]}],
      [.72,-.044,{Spine:[.07,.04,-.08],Chest:[.03,.23,-.11],UpperArmR:[-.58,.14,-.09],ForearmR:[-.36,.04,.12],UpperArmL:[-.34,-.11,-.14],ForearmL:[.18,0,-.03],HandL:[.19,.14,-.07]}],
      [.88,-.006,{Head:[.04,-.06,.07],UpperArmR:[-.05,.04,-.13],HandL:[-.08,0,0]}]
    ],
    cast:[
      [.143,-.064,{Spine:[.115,.09,0],Chest:[.055,.18,-.07],UpperArmL:[.13,-.13,-.02],ForearmL:[1.05,0,-.05],HandL:[.21,-.08,.18],UpperArmR:[-.05,.15,-.22],Head:[.15,-.08,.13]}],
      [.235,-.135,{Spine:[.218,.11,-.035],Chest:[.11,.08,-.14],UpperArmL:[-.12,-.26,.06],ForearmL:[1.52,0,-.13],HandL:[.18,.21,.12],UpperArmR:[-.27,.24,-.12],Head:[.18,.07,.06]}],
      [.33,-.017,{Spine:[-.064,0,.04],Chest:[-.055,-.18,.02],UpperArmL:[-.84,-.1,.15],ForearmL:[1.15,.12,.08],HandL:[-.51,.19,-.13],UpperArmR:[-.47,.12,-.31],ForearmR:[-.31,0,0]}],
      [.4,.031,{Spine:[-.186,-.08,.06],Chest:[-.133,-.12,.074],Head:[-.061,-.04,.18],UpperArmL:[-1.56,-.11,.21],ForearmL:[.98,.08,.19],HandL:[-.54,.27,-.08],UpperArmR:[-.92,-.11,-.42],ForearmR:[-.6,0,.14]}],
      [.565,.018,{Spine:[-.136,-.14,.05],Chest:[-.116,-.05,.028],Head:[-.025,.16,.12],UpperArmL:[-1.27,-.14,.45],ForearmL:[.99,.09,.15],HandL:[-.055,.34,-.14],UpperArmR:[-1.21,-.09,-.41],ForearmR:[-.38,0,.09]}],
      [.76,-.028,{Chest:[0,.14,-.04],UpperArmL:[-.45,.07,.23],ForearmL:[.4,.04,.13],HandL:[.12,.19,-.1],UpperArmR:[-.49,0,-.26],ForearmR:[-.1,0,0]}]
    ],
    hit:[
      [.17,-.098,{Spine:[.235,0,-.136],Chest:[.13,-.18,-.12],Head:[.24,.19,.16],UpperArmL:[.36,0,.44],ForearmL:[.79,0,.13],UpperArmR:[.15,0,-.4]}],
      [.344,-.128,{Spine:[.21,0,-.096],Chest:[.123,-.12,-.05],Head:[.26,.14,.076],UpperArmL:[.32,0,.28],ForearmL:[1.1,0,.12],UpperArmR:[.31,0,-.3]}],
      [.63,-.037,{Spine:[.064,0,.08],Chest:[.03,.075,.04],Head:[.18,-.13,.025],UpperArmL:[-.14,-.18,-.02],ForearmL:[.38,0,-.19],UpperArmR:[.19,0,-.18]}],
      [.84,.005,{Spine:[-.032,0,.05],Head:[-.023,-.11,-.044],UpperArmL:[-.11,0,.06]}]
    ],
    death:[
      [.173,-.16,{Spine:[.26,0,-.14],Chest:[.125,-.17,-.09],Head:[.28,.14,.16],UpperArmL:[.14,0,.27],ForearmL:[.91,0,.21],ThighL:[-.57,0,0],ShinL:[.87,0,0],ThighR:[-.39,0,0],ShinR:[.73,0,0]}],
      [.38,-.44,{Hips:[.21,-.12,-.16],Spine:[.31,0,-.09],Chest:[.14,.12,0],Head:[.45,.23,.14],UpperArmL:[.19,0,.23],ForearmL:[1.48,0,.16],UpperArmR:[.06,0,-.18],ThighL:[-.63,0,0],ShinL:[1.42,0,0],ThighR:[-.54,0,0],ShinR:[1.18,0,0]}],
      [.606,-.57,{Hips:[.79,-.14,-.17],Spine:[.227,.05,-.026],Head:[.32,.31,.09],UpperArmL:[.34,0,.24],ForearmL:[1.53,0,.12],UpperArmR:[.04,0,-.16],ForearmR:[.29,0,-.08],ThighL:[-.46,0,.12],ShinL:[1.23,0,0],ThighR:[-.35,0,-.08],ShinR:[1.1,0,0]}],
      [.806,-.72,{Hips:[1.49,-.19,-.08],Spine:[.035,.06,.06],Chest:[-.076,.12,.04],Head:[.24,.53,.07],UpperArmL:[.38,0,.24],ForearmL:[1.58,0,.16],UpperArmR:[.16,0,-.32],ForearmR:[.42,0,-.08],ThighL:[-.27,0,.14],ShinL:[.71,0,0],ThighR:[-.38,0,-.16],ShinR:[.89,0,0]}],
      [1,-.72,{Hips:[1.398,-.19,-.08],Spine:[.015,.06,.06],Chest:[-.088,.12,.04],Head:[.27,.62,.07],UpperArmL:[.43,0,.21],ForearmL:[1.64,0,.16],UpperArmR:[.095,0,-.34],ForearmR:[.39,0,-.08],ThighL:[-.18,0,.14],ShinL:[.49,0,0],ThighR:[-.35,0,-.16],ShinR:[.77,0,0]}]
    ]
  },
  wildkeeper: {
    name:'Call of the earth',
    description:'Broad steps carry a low center of gravity. The whole body rises with the call.',
    stride:.51, knee:.85, crouch:.61, sway:.044, breath:.036, cloth:.12,
    stance:{
      Hips:[.035,-.10,-.026], Spine:[.103,-.08,.01], Chest:[.022,-.08,-.01],
      Neck:[.038,.1,0], Head:[-.16,.145,.02],
      UpperArmL:[-.15,-.14,.31], ForearmL:[-.83,-.05,-.2], HandL:[-.09,-.12,.06],
      UpperArmR:[.02,.13,-.36], ForearmR:[-.74,.04,.19], HandR:[-.07,.18,-.08]
    },
    attack:[
      [.142,-.078,{Spine:[.079,-.12,.04],Chest:[-.03,-.34,.04],UpperArmR:[-.47,-.24,-.38],ForearmR:[-.11,-.1,-.09],UpperArmL:[-.39,-.08,.09]}],
      [.246,-.052,{Spine:[-.095,-.21,.12],Chest:[-.084,-.42,.09],Head:[.126,.2,-.08],UpperArmR:[-1.26,-.38,-.41],ForearmR:[-.55,-.08,.12],UpperArmL:[-.44,0,.28]}],
      [.324,-.005,{Spine:[-.03,.09,.07],Chest:[-.04,-.16,.08],UpperArmR:[-1.62,-.29,-.18],ForearmR:[.14,-.08,.08],UpperArmL:[-.26,0,.38]}],
      [.4,-.085,{Spine:[.09,.14,-.045],Chest:[.063,.26,-.085],UpperArmR:[-1.32,.02,.13],ForearmR:[.41,.05,.14],UpperArmL:[.21,0,.46],Head:[.01,-.09,.13]}],
      [.565,-.143,{Spine:[.174,.23,-.12],Chest:[.12,.52,-.115],UpperArmR:[-.92,.3,.26],ForearmR:[.36,.08,.05],UpperArmL:[.48,0,.29],Head:[-.08,-.29,.13]}],
      [.78,-.072,{Spine:[.088,.09,-.05],Chest:[.08,.27,-.04],UpperArmR:[-.24,.14,.09],UpperArmL:[.08,0,.14],Head:[-.035,-.12,.06]}]
    ],
    cast:[
      [.135,-.114,{Spine:[.124,.13,-.03],Chest:[.067,.11,-.077],UpperArmL:[.07,-.08,.3],UpperArmR:[.12,.14,-.39],Head:[.08,-.11,.024]}],
      [.227,-.20,{Spine:[.206,.12,-.04],Chest:[.124,.08,-.042],UpperArmL:[-.18,-.18,.02],UpperArmR:[-.15,.25,.12],ForearmL:[.21,0,-.12],ForearmR:[.18,0,.19],Head:[.2,0,.025]}],
      [.336,-.042,{Spine:[-.075,.04,.01],Chest:[-.034,.07,.023],UpperArmL:[-1,-.15,.18],UpperArmR:[-1,.22,-.08],ForearmL:[-.07,0,-.02],ForearmR:[-.09,0,.11]}],
      [.4,.04,{Spine:[-.173,.015,.06],Chest:[-.114,-.043,.05],Head:[-.18,0,-.046],UpperArmL:[-1.54,0,.58],UpperArmR:[-1.65,.12,-.51],ForearmL:[-.03,0,.05],ForearmR:[-.02,0,-.01]}],
      [.592,.012,{Spine:[-.141,.03,.025],Chest:[-.085,.11,.043],Head:[-.08,.16,-.04],UpperArmL:[-1.29,.1,.89],UpperArmR:[-1.25,-.08,-.9],ForearmL:[.32,0,.14],ForearmR:[.31,0,-.11]}],
      [.806,-.046,{Spine:[.054,.05,.03],Chest:[.023,.08,.015],UpperArmL:[-.25,0,.55],UpperArmR:[-.31,0,-.51],ForearmL:[.07,0,.03]}]
    ],
    hit:[
      [.136,-.113,{Spine:[.154,.085,-.11],Chest:[.073,.21,-.07],Head:[.159,-.22,.134],UpperArmL:[-.42,0,.26],UpperArmR:[-.18,0,-.38]}],
      [.28,-.136,{Spine:[.1,.093,-.099],Chest:[.04,.15,-.06],Head:[.18,-.22,.07],UpperArmL:[-.39,0,.18],UpperArmR:[-.38,0,-.42]}],
      [.51,-.014,{Spine:[-.066,-.063,.064],Chest:[-.056,-.13,0],Head:[-.08,.12,.05],UpperArmL:[-.07,0,.13],UpperArmR:[-.1,0,-.12]}],
      [.76,-.017,{Spine:[.026,-.024,.018],Head:[.045,.06,0],UpperArmL:[.04,0,.07]}]
    ],
    death:[
      [.205,-.195,{Spine:[.17,0,-.07],Chest:[.106,.27,-.11],Head:[.18,-.09,.06],ThighL:[-.58,0,.1],ShinL:[.93,0,0],ThighR:[-.39,0,-.12],ShinR:[.76,0,0],UpperArmR:[-.22,0,-.48]}],
      [.394,-.356,{Hips:[.13,.14,-.28],Spine:[-.12,.15,-.12],Chest:[-.08,.11,-.1],Head:[-.13,.19,.04],UpperArmL:[-.44,.16,.27],UpperArmR:[-.47,0,-.52],ThighL:[-.84,0,.12],ShinL:[1.29,0,0],ThighR:[-.31,0,-.14],ShinR:[.91,0,0]}],
      [.62,-.57,{Hips:[.34,.19,-.98],Spine:[.143,0,-.117],Head:[.14,.13,.06],UpperArmL:[-.07,.15,-.45],UpperArmR:[-.71,-.14,-.37],ForearmR:[.24,0,0],ThighL:[-.44,0,.13],ShinL:[.94,0,0],ThighR:[-.21,0,-.07],ShinR:[.67,0,0]}],
      [.792,-.68,{Hips:[.31,.28,-1.56],Spine:[.124,0,.034],Head:[.18,.19,.03],UpperArmL:[.25,0,-1.13],UpperArmR:[-.73,-.14,-.32],ForearmL:[-.06,0,0],ForearmR:[.48,0,0],ThighL:[-.57,0,.1],ShinL:[.84,0,0],ThighR:[-.21,0,-.08],ShinR:[.34,0,0]}],
      [1,-.69,{Hips:[.29,.28,-1.45],Spine:[.09,0,.025],Head:[.27,.19,.01],UpperArmL:[.22,0,-1.05],UpperArmR:[-.62,-.14,-.26],ForearmL:[-.09,0,0],ForearmR:[.39,0,0],ThighL:[-.54,0,.11],ShinL:[.75,0,0],ThighR:[-.18,0,-.08],ShinR:[.32,0,0]}]
    ]
  },
  veilranger: {
    name:'Silent step',
    description:'Low, quick footwork and a still gaze give way to a sudden dart forward.',
    stride:.46, knee:.91, crouch:.73, sway:.018, breath:.022, cloth:.14,
    stance:{
      Hips:[.02,-.24,.04], Spine:[.093,-.113,-.047], Chest:[.034,-.175,-.023],
      Neck:[.037,.193,.017], Head:[-.151,.298,-.018],
      UpperArmL:[-.22,.07,.29], ForearmL:[-1.06,-.1,-.28], HandL:[.12,-.31,.08],
      UpperArmR:[.11,.2,-.28], ForearmR:[-1.18,.17,.14], HandR:[0,.21,-.08]
    },
    attack:[
      [.107,-.048,{Spine:[.045,.07,.037],Chest:[0,.08,.04],UpperArmR:[.23,-.06,-.13],ForearmR:[-.26,.1,.16],UpperArmL:[-.16,0,.23]}],
      [.206,-.081,{Spine:[.014,-.11,.092],Chest:[-.061,-.21,.108],Head:[.13,.21,-.16],UpperArmR:[.11,-.16,-.34],ForearmR:[-.56,.15,.11],UpperArmL:[-.42,0,.17]}],
      [.297,-.039,{Spine:[.07,.095,0],Chest:[-.02,.09,.02],UpperArmR:[-.64,-.1,-.17],ForearmR:[.089,0,.08],UpperArmL:[-.22,0,.18]}],
      [.4,-.073,{Spine:[.142,.21,-.081],Chest:[.039,.39,-.108],UpperArmR:[-1.49,.13,.09],ForearmR:[.96,-.06,-.04],UpperArmL:[.55,.14,.24],ForearmL:[.39,0,.04],Head:[-.12,-.21,.086]}],
      [.52,-.068,{Spine:[.102,.163,-.049],Chest:[.034,.43,-.12],UpperArmR:[-1.21,.23,.18],ForearmR:[.83,-.06,-.01],UpperArmL:[.5,.08,.34],ForearmL:[.31,0,.06]}],
      [.706,.009,{Chest:[-.067,.18,-.03],UpperArmR:[-.36,.11,-.19],ForearmR:[-.23,0,.04],UpperArmL:[.1,0,.17]}],
      [.86,-.008,{Chest:[0,-.11,.04],UpperArmR:[.07,0,-.08],ForearmR:[-.07,.09,.14]}]
    ],
    cast:[
      [.14,-.065,{Spine:[.09,.08,.104],Chest:[.074,.19,.11],UpperArmL:[-.21,-.24,-.09],ForearmL:[-.31,0,-.24],UpperArmR:[-.11,.36,.08],ForearmR:[-.36,0,.24]}],
      [.227,-.132,{Spine:[.174,.19,.132],Chest:[.045,.29,.036],Head:[.05,-.26,-.1],UpperArmL:[-.47,-.37,-.22],ForearmL:[-.46,0,-.28],UpperArmR:[-.46,.26,.18],ForearmR:[-.12,0,.27]}],
      [.335,-.049,{Spine:[.054,-.065,-.016],Chest:[.04,.11,-.06],UpperArmL:[-1.01,-.12,.16],ForearmL:[.21,0,-.06],UpperArmR:[-.27,-.07,-.3]}],
      [.4,-.019,{Spine:[.014,-.082,-.047],Chest:[.025,-.21,-.06],UpperArmL:[-1.47,.07,.44],ForearmL:[.84,0,.12],HandL:[-.43,.13,.17],UpperArmR:[.13,-.07,-.55],ForearmR:[.52,0,-.09]}],
      [.55,-.036,{Spine:[.038,-.125,-.097],Chest:[.04,-.17,-.12],UpperArmL:[-1.18,.19,.67],ForearmL:[.66,0,.13],HandL:[-.17,.1,.18],UpperArmR:[.38,-.12,-.51],ForearmR:[.53,0,-.1]}],
      [.735,-.055,{Spine:[.048,.03,-.024],Chest:[.012,.06,-.05],UpperArmL:[-.34,.055,.28],ForearmL:[.15,0,.07],UpperArmR:[.07,.02,-.13]}]
    ],
    hit:[
      [.115,-.131,{Spine:[.12,0,-.234],Chest:[.064,.27,-.074],Head:[.14,-.26,.22],UpperArmL:[-.46,0,.29],UpperArmR:[-.22,0,-.39]}],
      [.254,-.153,{Spine:[.154,.12,-.168],Chest:[.059,.25,-.054],Head:[.06,-.22,.08],UpperArmL:[-.29,0,.42],UpperArmR:[.1,0,-.48],ForearmR:[.16,0,.14]}],
      [.48,-.052,{Spine:[.078,0,.103],Chest:[0,-.11,0],Head:[-.045,.16,-.05],UpperArmL:[-.18,0,.21],UpperArmR:[.23,0,-.17]}],
      [.705,.014,{Spine:[-.025,-.03,.05],Chest:[-.025,-.08,.07],Head:[-.036,.12,.015],UpperArmR:[.05,0,-.11]}]
    ],
    death:[
      [.15,-.149,{Spine:[.18,.13,-.144],Chest:[.06,.22,-.09],Head:[.19,-.12,.135],UpperArmR:[-.43,0,-.37],ThighL:[-.42,0,.11],ShinL:[.68,0,0],ThighR:[-.42,0,-.12],ShinR:[.62,0,0]}],
      [.36,-.35,{Hips:[.21,.055,-.48],Spine:[.224,.09,-.11],Chest:[.065,.22,-.11],Head:[.19,-.12,.05],UpperArmL:[-.38,0,-.28],UpperArmR:[-.67,0,-.3],ForearmR:[.34,0,.03],ThighL:[-.81,0,.12],ShinL:[1.05,0,0],ThighR:[-.57,0,0],ShinR:[.9,0,0]}],
      [.58,-.587,{Hips:[.05,.06,-1.23],Spine:[.141,0,-.075],Chest:[.11,.12,-.07],Head:[.26,-.14,-.04],UpperArmL:[-.28,0,-.66],UpperArmR:[-.58,0,-.19],ForearmR:[.46,0,.07],ThighL:[-.74,0,.1],ShinL:[1.05,0,0],ThighR:[-.38,0,0],ShinR:[.72,0,0]}],
      [.733,-.676,{Hips:[-.22,.062,-1.615],Spine:[.157,0,-.04],Chest:[.115,.079,.045],Head:[.28,-.39,-.045],UpperArmL:[-.21,0,-.76],UpperArmR:[-.46,0,-.06],ForearmL:[-.24,0,0],ForearmR:[.14,0,.05],ThighL:[-.73,0,.09],ShinL:[1.02,0,0],ThighR:[-.29,0,-.07],ShinR:[.51,0,0]}],
      [1,-.658,{Hips:[-.17,.061,-1.53],Spine:[.175,0,-.021],Chest:[.092,.066,.037],Head:[.25,-.34,-.043],UpperArmL:[-.21,0,-.72],UpperArmR:[-.42,0,-.07],ForearmL:[-.28,0,0],ForearmR:[.05,0,.05],ThighL:[-.69,0,.08],ShinL:[.96,0,0],ThighR:[-.37,0,-.06],ShinR:[.67,0,0]}]
    ]
  }
};
