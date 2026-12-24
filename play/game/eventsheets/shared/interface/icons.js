// Побудова іконок інтерфейсу.

'use strict';

(() => {
  const paths = Object.freeze({
    combatAssist: 'M3 8L6 5 10 7 12 6 16 6 21 10 20 15 17 17 14 20 11 19 8 17 5 15 3 12ZM9 8L6 11 8 13Q9 14 11 12L13 10 18 15M11 16L14 18M8 14L11 17M18 6L21 9M3 8L6 5',
    teamAuto: 'M2 6H6L17 18H22M18 14L22 18L18 22M2 18H6L9 14M14 9L17 6H22M18 2L22 6L18 10',
    trainingRange:
      'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2ZM12 7A5 5 0 1 1 12 17A5 5 0 1 1 12 7ZM12 11V13M11 12H13',
    backpack288: 'M9 5V3H15V5M6 5H18L20 9V21H4V9ZM7 13H17V19H7ZM7 9H17M10 9V11M14 9V11',
    settings:
      'M10 3H14L15 6L18 6L21 9L19 12L21 15L18 18H15L14 21H10L9 18H6L3 15L5 12L3 9L6 6H9ZM12 9A3 3 0 1 0 12 15A3 3 0 1 0 12 9',
    menuMore: 'M5 12h.01M12 12h.01M19 12h.01',
    chevronRight: 'M9 5L16 12L9 19',
    passwordEye: 'M2 12c2.5-4 6-6 10-6s7.5 2 10 6c-2.5 4-6 6-10 6s-7.5-2-10-6z M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
    passwordEyeOff: 'M2 12c2.5-4 6-6 10-6s7.5 2 10 6c-2.5 4-6 6-10 6s-7.5-2-10-6z M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6 M3 3L21 21',
    delete: 'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
    storeCart:
      'M2 3H5L8 16H19L22 7H6M9 20A1.5 1.5 0 1 0 12 20A1.5 1.5 0 1 0 9 20M17 20A1.5 1.5 0 1 0 20 20A1.5 1.5 0 1 0 17 20',
    gift: 'M3 8H21V12H3ZM5 12V21H19V12M12 8V21M12 8C3 8 5 2 8 3C10 3 12 8 12 8ZM12 8C21 8 19 2 16 3C14 3 12 8 12 8Z',
    '0': 'M9 3H15M12 3V8M3 9V15M3 12H8M9 21H15M12 21V16M21 9V15M21 12H16M9 9H15V15H9Z',
    '1': 'M4 3H7L20 16L16 20L3 7V4ZM15 9L21 3V7L16 12M3 21L9 15M15 15L21 21M13 17L17 13M5 14L10 19',
    '2': 'M5 21V3H20V13H5M8 6H17V10H8Z',
    '3': 'M4 3H20V14L12 21L4 14ZM8 12L11 15L16 9',
    '5': 'M4 4H20V16H17V21H7V16H4ZM7 8H10V11H7ZM14 8H17V11H14ZM10 15H14M10 18V21M14 18V21',
    'documents': 'M6 3H14L19 8V21H6ZM14 3V8H19M9 12H16M9 16H16',
    'servers': 'M3 3H21V10H3ZM3 14H21V21H3ZM6 6H8M6 17H8M13 6H18M13 17H18',
    'options': 'M9 3H15V6H18V9H21V15H18V18H15V21H9V18H6V15H3V9H6V6H9ZM9 9H15V15H9Z',
    'stats': 'M4 21H20M5 12H8V18H5ZM10 4H13V18H10ZM15 8H18V18H15Z',
    'all': 'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
    'bots': 'M5 7H19V20H5ZM12 7V3M10 3H14M2 10V17M22 10V17M8 10H10V12H8ZM14 10H16V12H14ZM9 16H15',
    'play': 'M5 3L21 12L5 21Z',
    'music': 'M3 9H7L12 5V19L7 15H3ZM15.5 8.5Q19 12 15.5 15.5M19 5.5Q24 12 19 18.5',
    'musicOff': 'M3 9H7L12 5V19L7 15H3ZM16 9L21 14M21 9L16 14',
    'full': 'M9 3H3V9M15 3H21V9M3 15V21H9M21 15V21H15',
    'exitFull': 'M3 9H9V3M15 3V9H21M9 21V15H3M15 21V15H21',
    'edit': 'M4 20L5 15L17 3L21 7L9 19ZM14 6L18 10',
    'refresh': 'M20 10A8 8 0 1 0 19 16M20 4V10H14',
    'network': 'M2 3H9V9H2ZM15 3H22V9H15ZM8 16H16V22H8ZM5 9V12H19V9M12 12V16',
    'key': 'M13 8A5 5 0 1 1 3 8A5 5 0 1 1 13 8ZM12 12L21 21M17 17L20 14',
    'back': 'M21 12H4M10 6L4 12L10 18',
    'exit': 'M12 3H21V21H12M3 12H16M11 7L16 12L11 17',
    'check': 'M3 12L9 18L21 6',
    'optic': 'M3 3H21V21H3ZM7 7H17V17H7ZM12 7V10M12 14V17M7 12H10M14 12H17',
    'controls': 'M2 5H22V19H2ZM5 9H8M11 9H14M17 9H19M5 13H8M11 13H14M17 13H19M7 16H17',
    'assault': 'M2 7H22V12H14L12 17H8V12H2ZM3 12V17H6V12',
    'recon': 'M3 3H21V21H3ZM12 3V9M12 15V21M3 12H9M15 12H21M10 10H14V14H10Z',
    'medic': 'M9 3H15V9H21V15H15V21H9V15H3V9H9Z',
    'engineer': 'M4 3H9V8H15V3H20V10L15 15V22H9V15L4 10Z',
    'support': 'M3 8L5 3L7 8V21H3ZM10 8L12 3L14 8V21H10ZM17 8L19 3L21 8V21H17Z',
    'team': 'M3 3H10V10H3ZM14 3H21V10H14ZM2 13H11V21H2ZM13 13H22V21H13Z',
    'role': 'M3 3H21V14L12 22L3 14ZM7 7H17V12H7Z',
    'primary': 'M2 7H22V12H14L12 17H8V12H2ZM3 12V17H6V12',
    'side': 'M3 5H21V11H11L8 21H3L6 11H3Z',
    'knife': 'M3 21L8 16M6 13L11 18M9 14L21 3L19 12L13 18',
    'grenade': 'M7 7H17L20 10V20H4V10ZM10 7V3H16V7M8 12H16M8 16H16',
    'special': 'M3 17V9H21V17ZM6 17V21H18V17M9 9V5H15V9',
    'search': 'M15.5 10A5.5 5.5 0 1 1 4.5 10A5.5 5.5 0 1 1 15.5 10ZM14 14L21 21',
    'create': 'M12 4V20M4 12H20',
    'filter': 'M3 5H21L14 13V19L10 21V13Z',
    'code': 'M8 8L3 12L8 16M16 8L21 12L16 16M14 4L10 20',
    'auto': 'M3 7H20M16 3L20 7L16 11M21 17H4M8 13L4 17L8 21',
    'lock': 'M7 11V7A5 5 0 0 1 17 7V11M5 11H19V21H5ZM12 14V17',
    'lockOpen': 'M7 11V7A5 5 0 0 1 16.8 5.7M5 11H19V21H5ZM12 14V17',
    'grid': 'M3 3H21V21H3ZM3 9H21M3 15H21M9 3V21M15 3V21',
    'move':
      'M3 12H21M12 3V21M3 12L6 9M3 12L6 15M21 12L18 9M21 12L18 15M12 3L9 6M12 3L15 6M12 21L9 18M12 21L15 18',
    'undo': 'M9 5L4 10L9 15M4 10H13A7 7 0 0 1 20 17',
    'redo': 'M15 5L20 10L15 15M20 10H11A7 7 0 0 0 4 17',
    'save': 'M4 3H17L20 6V21H4ZM8 3V9H16V3M8 21V14H16V21',
    'newMap': 'M4 4H20V20H4ZM12 8V16M8 12H16',
    'collection': 'M4 7H20V21H4ZM8 7V3H16V7M4 12H20M10 12V15H14V12',
    'tool': 'M4 20L13 11M10 5L14 3L21 10L19 14Z',
    'close': 'M6 6L18 18M18 6L6 18',
    'starOutline': 'M12 2L15 9L22 9.5L16.5 14L18.5 21L12 17L5.5 21L7.5 14L2 9.5L9 9Z'
  });
  const solids = Object.freeze({
    stamina: 'M11.5 1 3 11h6l-1 8 9-11h-6z',
    combatElimination: 'M12 2C6.6 2 3 6.2 3 11C3 14.4 4.8 16.5 7.4 17.6V19.8C7.4 21 8.3 22 9.5 22H14.5C15.7 22 16.6 21 16.6 19.8V17.6C19.2 16.5 21 14.4 21 11C21 6.2 17.4 2 12 2ZM8.1 8C6.5 8 5.8 9.2 5.8 10.9C5.8 12.6 6.9 13.4 8.3 13.4C9.7 13.4 10.4 12.1 10.4 10.8C10.4 9.3 9.6 8 8.1 8ZM15.9 8C14.4 8 13.6 9.3 13.6 10.8C13.6 12.1 14.3 13.4 15.7 13.4C17.1 13.4 18.2 12.6 18.2 10.9C18.2 9.2 17.5 8 15.9 8ZM12 13.8L10.5 16.6H13.5ZM10 19H11V22H10ZM13 19H14V22H13Z',
    combatExperience: 'M12 1L14.4 5.8L19.8 6.6L15.9 10.3L16.8 15.5L12 13L7.2 15.5L8.1 10.3L4.2 6.6L9.6 5.8ZM12 16.1L20 22.1H15.6L12 19.4L8.4 22.1H4Z',
    classAssault:
      'M1 8H4L6.5 10H9V7H16V9H19V10H23V12H16L15 14H13L15 20H11L9 15H7L5 18H3V13H1ZM10 12V14H13V12Z',
    classSniper:
      'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2ZM12 5A7 7 0 1 0 12 19A7 7 0 1 0 12 5ZM11 5H13V9H11ZM11 15H13V19H11ZM5 11H9V13H5ZM15 11H19V13H15ZM11 11H13V13H11Z',
    classMedic:
      'M8 3H16V6H20L22 8V20L20 22H4L2 20V8L4 6H8ZM10 5V6H14V5ZM10 9V12H7V16H10V19H14V16H17V12H14V9Z',
    classEngineer:
      'M15 2L19 2L15 6L18 9L22 5L22 10L19 13H15L6 22H3L1 20V17L11 7V5ZM4 17L6 19L8 17L6 15Z',
    classSupport:
      'M1 7L4 4H20L23 7V21H1ZM3 8V10H21V8ZM5 14L7 11.5L9 14V19H5ZM10 14L12 11.5L14 14V19H10ZM15 14L17 11.5L19 14V19H15Z',
    teamBlue:
      'M12 1L22 5V13Q22 19 12 23Q2 19 2 13V5Z M12 5L14 10H19L15 13L17 18L12 15L7 18L9 13L5 10H10Z',
    teamRed:
      'M12 1L22 5V13Q22 19 12 23Q2 19 2 13V5Z M12 5C13 9 18 11 17 15A5 5 0 0 1 7 15C7 12 9 9 10 8V12Z',
    teamGreen:
      'M12 1L22 5V13Q22 19 12 23Q2 19 2 13V5Z M12 5L17 12H14L19 16H13V19H11V16H5L10 12H7Z',
    teamYellow:
      'M12 1L22 5V13Q22 19 12 23Q2 19 2 13V5Z M12 5H17L13 11H18L9 19L11 13H6Z',
    navProfile:
      'M16 2.5A6.25 6.25 0 1 1 16 15A6.25 6.25 0 1 1 16 2.5ZM16 17.5C23.7 17.5 29 21.25 29 26V27.5A1.5 1.5 0 0 1 27.5 29H4.5A1.5 1.5 0 0 1 3 27.5V26C3 21.25 8.3 17.5 16 17.5Z',
    navClan:
      'M3 2H29V5.5H3ZM4.5 7H27.5V22.5L16 30L4.5 22.5Z',
    navRank:
      'M3 14H10V28H3ZM12 4H20V28H12ZM22 18H29V28H22Z',
    // Візуально спрощений силует лопати BX06 для малих розмірів меню.
    navBattle:
      'M4 4H11V6.5H6.5V11H4ZM21 4H28V11H25.5V6.5H21ZM4 21H6.5V25.5H11V28H4ZM25.5 21H28V28H21V25.5H25.5ZM12 9L23 16L12 23Z',
    navStoreBag:
      'M9 10V8a7 7 0 0 1 14 0v2h4l2 19H3l2-19h4Zm4 0h6V8a3 3 0 0 0-6 0v2ZM12 13l-2 4v8h4v-8zM20 13l-2 4v8h4v-8z',
    playOnline:
      'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2ZM4.14 11H8.1A20 20 0 0 1 9.78 4.35A8 8 0 0 0 4.14 11ZM14.22 4.35A20 20 0 0 1 15.9 11H19.86A8 8 0 0 0 14.22 4.35ZM10.1 11H13.9C13.77 8.35 13.06 6.03 12 4.4C10.94 6.03 10.23 8.35 10.1 11ZM4.14 13A8 8 0 0 0 9.78 19.65A20 20 0 0 1 8.1 13ZM19.86 13H15.9A20 20 0 0 1 14.22 19.65A8 8 0 0 0 19.86 13ZM10.1 13C10.23 15.65 10.94 17.97 12 19.6C13.06 17.97 13.77 15.65 13.9 13Z',
    '0': 'M11 2H13V8H11ZM11 16H13V22H11ZM2 11H8V13H2ZM16 11H22V13H16ZM11 11H13V13H11Z',
    '1': 'M3 3H7V7H10V3H14V7H17V3H21V11H19V22H5V11H3ZM10 16H14V22H10ZM7 11H10V14H7ZM14 11H17V14H14Z',
    '2': 'M3 2H5V22H3ZM7 3H21V5H19V11H21V13H7Z',
    '3': 'M3 3H21V14H19V17H16V20H13V22H11V20H8V17H5V14H3ZM11 7H13V11H17V13H13V17H11V13H7V11H11Z',
    '5': 'M6 2H18V4H21V16H17V21H7V16H3V4H6ZM6 7H10V11H6ZM14 7H18V11H14ZM11 12H13V14H11ZM9 17H11V21H9ZM13 17H15V21H13Z',
    'profile': 'M12 2.5A4.5 4.5 0 1 1 12 11.5A4.5 4.5 0 1 1 12 2.5ZM3 21V18Q3 13 12 13Q21 13 21 18V21Z',
    'trophy': 'M6 2H18V4H22V11H20V14H17V16H14V19H18V22H6V19H10V16H7V14H4V11H2V4H6ZM4 6V10H6V6ZM18 6V10H20V6Z',
    statLevel: 'M3 3H21V14L12 22L3 14ZM6 9V13L12 9L18 13V9L12 5ZM6 14V17L12 13L18 17V14L12 10Z',
    'assault': 'M2 8H18V10H22V13H15L12 19H8L10 13H2ZM4 10V11H8V10Z',
    'recon':
      'M11 2H13V5A7 7 0 0 1 19 11H22V13H19A7 7 0 0 1 13 19V22H11V19A7 7 0 0 1 5 13H2V11H5A7 7 0 0 1 11 5ZM12 7A5 5 0 1 0 12 17A5 5 0 1 0 12 7ZM12 10A2 2 0 1 1 12 14A2 2 0 1 1 12 10Z',
    'engineer': 'M4 3H8V8H16V3H20V10L15 15V21H9V15L4 10ZM11 16H13V19H11Z',
    'support':
      'M3 7L6 2L9 7V22H3ZM10 7L13 2L16 7V22H10ZM17 7L19.5 2L22 7V22H17ZM4 17H8V19H4ZM11 17H15V19H11ZM18 17H21V19H18Z',
    'interface': 'M2 3H22V21H2ZM5 6V9H19V6ZM5 12V18H10V12ZM13 12V18H19V12Z',
    'controls':
      'M1 5H23V19H1ZM4 8V10H7V8ZM9 8V10H12V8ZM14 8V10H17V8ZM19 8V10H21V8ZM4 12V14H7V12ZM9 12V14H12V12ZM14 12V14H17V12ZM19 12V14H21V12ZM6 16V17H18V16Z',
    'play': 'M6 3L21 12 6 21Z',
    'stats': 'M3 14H7V21H3ZM10 3H14V21H10ZM17 9H21V21H17Z',
    'medic': 'M9 3H15V9H21V15H15V21H9V15H3V9H9Z',
    'graphics': 'M2 3H22V17H14V20H19V22H5V20H10V17H2ZM5 6V14H19V6Z',
    'options':
      'M10 2H14L15 5L17 6L20 5L22 9L19 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L7 18L4 19L2 15L5 13V11L2 9L4 5L7 6L9 5ZM12 8A4 4 0 1 0 12 16A4 4 0 1 0 12 8Z',
    'bots': 'M9 2H15V5H20V8H22V17H20V21H4V17H2V8H4V5H9ZM7 9V12H10V9ZM14 9V12H17V9ZM8 16V18H16V16Z',
    'servers': 'M2 3H22V10H2ZM2 14H22V21H2ZM5 5V8H8V5ZM5 16V19H8V16Z',
    'all': 'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
    'armor': 'M3 3H21V15L12 22L3 15ZM7 7V13L12 17L17 13V7Z',
    'helmet': 'M7 3H17V5H20V8H22V16H18V21H4V16H2V8H4V5H7ZM6 8V10H18V8ZM6 16V18H14V16Z',
    'vest': 'M7 2H10V6H14V2H17L21 7V22H3V7ZM6 10V12H18V10ZM6 15V19H11V15ZM13 15V19H18V15Z',
    'elimination': 'M6 3H18V5H21V15H17V21H7V15H3V5H6ZM6 7H10V11H6ZM14 7H18V11H14ZM10 15H14V18H10Z',
    'star': 'M12 2L15 9L22 9.5L16.5 14L18.5 21L12 17L5.5 21L7.5 14L2 9.5L9 9Z',
    'headshot':
      'M11 2H13V5A7 7 0 0 1 19 11H22V13H19A7 7 0 0 1 13 19V22H11V19A7 7 0 0 1 5 13H2V11H5A7 7 0 0 1 11 5ZM12 7A5 5 0 1 0 12 17A5 5 0 1 0 12 7ZM12 10A2 2 0 1 1 12 14A2 2 0 1 1 12 10Z',
    'health': 'M9 3H15V9H21V15H15V21H9V15H3V9H9Z',
    'primary': 'M2 8H18V10H22V13H15L12 19H8L10 13H2ZM4 10V11H8V10Z'
  });
  const aliases = Object.freeze({
    statBattles: 'navBattle',
    navSettings: 'options',
    'Counter': '0',
    'Battle': '1',
    'Capture': '2',
    'Survival': '3',
    'Zombies': '5',
    'Infection': '5',
    'All': 'all',
    'offline': 'offlineError',
    'online': 'network',
    'lobby': 'profile',
    'arsenal': 'collection',
    'shop': 'storeCart',
    'weaponwork': 'tool'
  });
  const statePaths = Object.freeze({
    loading: 'M12 3A9 9 0 1 1 3 12',
    warning: 'M12 3L22 21H2ZM12 9V14M12 17V18',
    error: 'M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2ZM8 8L16 16M16 8L8 16',
    empty: 'M3 13L6 4H18L21 13V21H3ZM3 13H8L10 16H14L16 13H21',
    offlineError: 'M3 7.5Q12 .5 21 7.5M6 11Q12 6 18 11M9 14.5Q12 12 15 14.5M10 17.5L14 21.5M14 17.5L10 21.5',
    userEmpty: 'M12 3A4 4 0 1 1 12 11A4 4 0 1 1 12 3M3 21V18Q3 13 12 13Q21 13 21 18V21M3 3L21 21',
    clock: 'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3M12 7V12L16 14'
  });
  const NS = 'http://www.w3.org/2000/svg';
  // Повноколірні прапори мов уже в бібліотеці іконок: без запиту зображення при відкритті вкладки.
  const languageFlagMarkup = Object.freeze({
    "cs": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"12\" fill=\"#fff\" /><rect x=\"0\" y=\"12\" width=\"36\" height=\"12\" fill=\"#d7141a\" /><path fill=\"#11457e\" d=\"M0 0 18 12 0 24Z\" />",
    "de": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"8\" fill=\"#000\" /><rect x=\"0\" y=\"8\" width=\"36\" height=\"8\" fill=\"#dd0000\" /><rect x=\"0\" y=\"16\" width=\"36\" height=\"8\" fill=\"#ffce00\" />",
    "en": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"24\" fill=\"#163b78\" /><path d=\"M0 0L36 24M36 0L0 24\" stroke=\"#fff\" stroke-width=\"5.4\" /><path d=\"M0 0L36 24M36 0L0 24\" stroke=\"#cf142b\" stroke-width=\"2.1\" /><path d=\"M18 0V24M0 12H36\" stroke=\"#fff\" stroke-width=\"7.8\" /><path d=\"M18 0V24M0 12H36\" stroke=\"#cf142b\" stroke-width=\"4.5\" />",
    "es": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"24\" fill=\"#aa151b\" /><rect x=\"0\" y=\"6\" width=\"36\" height=\"12\" fill=\"#f1bf00\" /><g transform=\"translate(9 8)\"><path fill=\"#aa151b\" d=\"M0 1h5v5q-2.5 3-5 0z\" /><path fill=\"#fff\" d=\"M.6 2h1.7v2H.6zM2.7 4h1.7v2H2.7z\" /><path stroke=\"#9b7327\" stroke-width=\".6\" d=\"M0 0h5M-1 2v5M6 2v5\" /><path fill=\"#f2cb55\" d=\"M0 0 1-1 2 0 3-1 4 0 5-1v2H0z\" /></g>",
    "fr": "<rect x=\"0\" y=\"0\" width=\"12\" height=\"24\" fill=\"#0055a4\" /><rect x=\"12\" y=\"0\" width=\"12\" height=\"24\" fill=\"#fff\" /><rect x=\"24\" y=\"0\" width=\"12\" height=\"24\" fill=\"#ef4135\" />",
    "id": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"12\" fill=\"#ce1126\" /><rect x=\"0\" y=\"12\" width=\"36\" height=\"12\" fill=\"#fff\" />",
    "it": "<rect x=\"0\" y=\"0\" width=\"12\" height=\"24\" fill=\"#009246\" /><rect x=\"12\" y=\"0\" width=\"12\" height=\"24\" fill=\"#fff\" /><rect x=\"24\" y=\"0\" width=\"12\" height=\"24\" fill=\"#ce2b37\" />",
    "pl": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"12\" fill=\"#fff\" /><rect x=\"0\" y=\"12\" width=\"36\" height=\"12\" fill=\"#dc143c\" />",
    "pt-BR": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"24\" fill=\"#009b3a\" /><path fill=\"#ffdf00\" d=\"M18 3 33 12 18 21 3 12Z\" /><circle cx=\"18\" cy=\"12\" r=\"6.5\" fill=\"#002776\" /><path d=\"M12 10Q19 8 24 14\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.5\" /><polygon fill=\"#fff\" points=\"15.000,12.600 15.090,12.876 15.380,12.876 15.145,13.047 15.235,13.324 15.000,13.153 14.765,13.324 14.855,13.047 14.620,12.876 14.910,12.876\" /><polygon fill=\"#fff\" points=\"17.000,14.300 17.090,14.576 17.380,14.576 17.145,14.747 17.235,15.024 17.000,14.853 16.765,15.024 16.855,14.747 16.620,14.576 16.910,14.576\" /><polygon fill=\"#fff\" points=\"21.000,14.600 21.090,14.876 21.380,14.876 21.145,15.047 21.235,15.324 21.000,15.153 20.765,15.324 20.855,15.047 20.620,14.876 20.910,14.876\" /><polygon fill=\"#fff\" points=\"19.000,13.400 19.090,13.676 19.380,13.676 19.145,13.847 19.235,14.124 19.000,13.953 18.765,14.124 18.855,13.847 18.620,13.676 18.910,13.676\" /><polygon fill=\"#fff\" points=\"22.000,12.500 22.090,12.776 22.380,12.776 22.145,12.947 22.235,13.224 22.000,13.053 21.765,13.224 21.855,12.947 21.620,12.776 21.910,12.776\" /><polygon fill=\"#fff\" points=\"14.000,11.400 14.090,11.676 14.380,11.676 14.145,11.847 14.235,12.124 14.000,11.953 13.765,12.124 13.855,11.847 13.620,11.676 13.910,11.676\" /><polygon fill=\"#fff\" points=\"19.600,8.900 19.690,9.176 19.980,9.176 19.745,9.347 19.835,9.624 19.600,9.453 19.365,9.624 19.455,9.347 19.220,9.176 19.510,9.176\" />",
    "ro": "<rect x=\"0\" y=\"0\" width=\"12\" height=\"24\" fill=\"#002b7f\" /><rect x=\"12\" y=\"0\" width=\"12\" height=\"24\" fill=\"#fcd116\" /><rect x=\"24\" y=\"0\" width=\"12\" height=\"24\" fill=\"#ce1126\" />",
    "tr": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"24\" fill=\"#e30a17\" /><circle cx=\"13\" cy=\"12\" r=\"6.4\" fill=\"#fff\" /><circle cx=\"14.8\" cy=\"12\" r=\"5.15\" fill=\"#e30a17\" /><polygon fill=\"#fff\" points=\"22.000,8.800 22.719,11.011 25.043,11.011 23.163,12.378 23.881,14.589 22.000,13.222 20.119,14.589 20.837,12.378 18.957,11.011 21.281,11.011\" />",
    "uk": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"12\" fill=\"#0057b7\" /><rect x=\"0\" y=\"12\" width=\"36\" height=\"12\" fill=\"#ffd700\" />",
  });
  window.createGameLanguageFlag = function (code) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 36 24');
    svg.setAttribute('width', '36');
    svg.setAttribute('height', '24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (Object.hasOwn(languageFlagMarkup, code)) svg.innerHTML = languageFlagMarkup[code];
    return svg;
  };
  let clanIconSequence = 0;
  window.createGameIcon = function (key, label) {
    key = aliases[key] || String(key);
    const d = solids[key] || paths[key] || statePaths[key] || paths.all,
      filled = Object.hasOwn(solids, key);
    const svg = document.createElementNS(NS, 'svg'),
      p = document.createElementNS(NS, 'path');
    // Центруємо силует і нормалізуємо його видимий розмір без спотворення пропорцій.
    const opticalViewBoxes = {
      navBattle: '2 2 28 28',
      navPlayShovels: '0 -0.6 32 32',
      navProfile: '0 0 32 32',
      navStoreBag: '-0.5 -1.5 33 33',
      navRank: '1 1 30 30',
      navClan: '0 0.5 32 32',
      stamina: '0 0 20 20',
      chevronRight: '4 2 16 20',
      classAssault: '-1 0.5 26 26',
      classSniper: '0 0 24 24',
      classMedic: '0 0.5 24 24',
      classEngineer: '-0.5 0 24 24',
      classSupport: '-1 -0.5 26 26'
    };
    svg.setAttribute('viewBox', opticalViewBoxes[key] || '0 0 24 24');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('focusable', 'false');
    svg.classList.add('gameVectorIcon');
    if (key === 'chevronRight') svg.classList.add('gameChevronIcon');
    if (label) {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
    } else svg.setAttribute('aria-hidden', 'true');
    if (key === 'navClan') {
      const id = 'kubumix-clan-mask-' + (++clanIconSequence);
      const defs = document.createElementNS(NS, 'defs'),
        mask = document.createElementNS(NS, 'mask'),
        background = document.createElementNS(NS, 'rect');
      mask.setAttribute('id', id);
      mask.setAttribute('maskUnits', 'userSpaceOnUse');
      mask.setAttribute('x', '0');mask.setAttribute('y', '0');
      mask.setAttribute('width', '32');mask.setAttribute('height', '32');
      mask.style.maskType = 'luminance';
      background.setAttribute('width', '32');background.setAttribute('height', '32');
      background.style.fill = '#fff';background.style.stroke = 'none';
      mask.append(background);
      const shovel = 'M9.5 2H22.5V8L19.2 12H17.8V23.5H21.5V28L19 31H13L10.5 28V23.5H14.2V12H12.8L9.5 8ZM13 26V28H19V26Z';
      for (const angle of [-42, 42]) {
        const blade = document.createElementNS(NS, 'path');
        blade.setAttribute('d', shovel);
        blade.setAttribute('transform', 'translate(16 17.3) rotate(' + angle + ') scale(.59) translate(-16 -16)');
        blade.setAttribute('fill-rule', 'evenodd');
        blade.style.fill = '#000';blade.style.stroke = 'none';
        mask.append(blade);
      }
      defs.append(mask);
      p.setAttribute('d', d);
      p.setAttribute('mask', 'url(#' + id + ')');
      p.style.fill = 'currentColor';p.style.stroke = 'none';
      svg.append(defs, p);
      return svg;
    }
    if (key === 'navPlayShovels') {
      const shovel = 'M9.5 2H22.5V8L19.2 12H17.8V23.5H21.5V28L19 31H13L10.5 28V23.5H14.2V12H12.8L9.5 8ZM13 26V28H19V26Z';
      for (const angle of [-45, 45]) {
        const blade = document.createElementNS(NS, 'path');
        blade.setAttribute('d', shovel);
        blade.setAttribute('transform', 'rotate(' + angle + ' 16 16)');
        blade.setAttribute('fill-rule', 'evenodd');
        blade.style.fill = 'currentColor';
        blade.style.stroke = 'none';
        svg.append(blade);
      }
      return svg;
    }
    if (key === 'premiumCrown') {
      svg.setAttribute('width', '13');
      svg.setAttribute('height', '13');
      svg.innerHTML = '<path d="M2.5 7.1 7.2 11l4.8-7 4.8 7 4.7-3.9-2.7 12.4H5.2Z" fill="#d18a22" stroke="#70491d" stroke-width=".7" stroke-linejoin="round"/><path d="M2.5 7.1 7.2 11 12 4v15.5H5.2Z" fill="#ffe08a"/><path d="m12 4 4.8 7 4.7-3.9-2.7 12.4H12Z" fill="currentColor"/><path d="m12 10 3.1 3.8-3.1 3.8-3.1-3.8Z" fill="#fff3c7" stroke="#b27524" stroke-width=".6"/><path d="M5.3 20h13.4v2H5.3Z" fill="#ffcc60"/><path d="M6.1 20.5h11.8" stroke="#fff0b4" stroke-width=".7"/><circle cx="2.5" cy="6.4" r="1.5" fill="#ffdd84"/><circle cx="12" cy="3.1" r="1.8" fill="#ffe7a3"/><circle cx="21.5" cy="6.4" r="1.5" fill="#ffdd84"/>';
      return svg;
    }
    if (key === 'headshot') {
      svg.setAttribute('viewBox', '-7 -3 41 30');
      const add = (d, fill, stroke = 'none', width = '0') => {
        const q = document.createElementNS(NS, 'path');
        q.setAttribute('d', d);
        q.setAttribute('fill', fill);
        q.setAttribute('stroke', stroke);
        q.setAttribute('stroke-width', width);
        q.setAttribute('stroke-linejoin', 'miter');
        svg.append(q);
      };
      add('M-6 10L3 7L5 8L-6 12Z', '#e5b15d', '#15202a', '.8');
      add('M7 2H17L21 6V15L18 18H16V22H8V18H6L3 15V6Z', '#f4f7fa', '#15202a', '1.4');
      add('M3.8 12H5.6V15L9.4 17H14.6L18.4 15H20.2V15L17.6 17.5H15.3V21.3H8.7V17.5H6.4L3.8 15Z', '#a8bac7');
      add('M6 8H10V13H6ZM14 8H18V13H14ZM12 13L10.3 16H13.7ZM10 19H11V22H10ZM13 19H14V22H13Z', '#15202a');
      add('M18 5L21 4L20 7L23 8L20 10L18 8Z', '#15202a');
      add('M21 7L26 5L27 7L22 9Z', '#ecc480', '#15202a', '.8');
      add('M26 4L30 2L33 3L33 5L29 7L27 7Z', '#e7ac57', '#15202a', '1');
      add(
        'M22 0L25 -1L26 2L23 3ZM27 11L30 10L31 13L28 14ZM23 15L26 16L25 19L22 18Z',
        '#edf3f8',
        '#15202a',
        '1'
      );
      return svg;
    }
    p.setAttribute('d', d);
    p.setAttribute('fill-rule', key === 'navBattle' ? 'nonzero' : 'evenodd');
    p.style.fill = filled ? 'currentColor' : 'none';
    p.style.stroke = filled ? 'none' : 'currentColor';
    p.style.strokeWidth = '1.8';
    p.style.strokeLinecap = 'round';
    p.style.strokeLinejoin = 'round';
    svg.append(p);
    return svg;
  };
})();

window.uiState = function (kind, title, description = '', options = {}) {
  const node = document.createElement('div'),
    heading = uiElement('strong', 'ui-icons-heading-strong');
  node.className = 'uiState' + (options.compact ? ' uiStateCompact' : '');
  node.dataset.kind = kind;
  node.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  if (kind === 'loading') return window.gameLoading.panel(title, description, options);
  // Текстові стани не створюють порожній блок або декоративну піктограму.
  if (options.icon !== false) {
    const icon = document.createElement('span');
    icon.className = 'uiStateIcon';
    icon.append(window.createGameIcon(options.icon || {
      error: 'warning', warning: 'warning', empty: 'empty', search: 'search',
      offline: 'offlineError', success: 'check', select: 'profile'
    }[kind] || 'documents'));
    node.append(icon);
  }
  heading.textContent = title;
  node.append(heading);
  if (description) {
    const text = document.createElement('span');
    text.className = 'uiStateDescription';
    text.textContent = description;
    node.append(text);
  }
  if (options.action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'uiStateAction mainMenuSecondary';
    button.textContent = options.actionLabel;
    button.onclick = options.action;
    node.append(button);
  }
  return node;
};
window.inlineState = function (node, kind, text) {
  node.replaceChildren();
  node.classList.toggle('inlineState', !!text);
  kind = statusKind(text, kind);
  node.dataset.kind = kind;
  if (text && kind === 'loading') return window.gameLoading.inline(node, text);
  if (text) {
    node.append(
      window.createGameIcon(
        {
          error: 'error',
          warning: 'warning',
          funds: 'warning',
          success: 'check',
          offline: 'offlineError'
        }[
          kind
        ] || 'documents'
      ),
      document.createTextNode(text)
    );
  }
};
