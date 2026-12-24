// Битва: власні правила конфігурації, карти й оформлення вступу.
'use strict';
registerGameMode(1, {
  "config": {
    "name": "Battle",
    "desc": "4 TEAMS, HOLD THE CENTER, 500 POINTS",
    "limit": 500,
    "teams": 4
  },
  "labels": [
    "BATTLE",
    "БИТВА"
  ],
  "maps": [
    0,
    1,
    5,
    7,
    8,
    25,
    28,
    55
  ],
  "waiting": ["WARM-UP", "РОЗМИНКА"],
  "countdown": ["BATTLE STARTS IN", "ПОЧАТОК БИТВИ ЧЕРЕЗ"],
  "intro": [
    "БИТВА",
    "Захопіть центр карти та утримуйте його.",
    "BATTLE",
    "Capture and hold the center of the map.",
    "1"
  ]
});
