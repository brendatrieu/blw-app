import type { RecipeSeed } from './types'

// One single-ingredient "Simple <food>" recipe per catalog food (ledger item 253),
// with one exception: `category: 'spice'` foods have NO basic (item 331). A spice
// is a seasoning, not a serving — "Simple cinnamon" would be a recipe for a pinch.
// Neither do lemon and onion (items 484, 728), which are only ever ingredients of
// composite recipes.
//
// These exist so every food in the catalog has an obvious "just serve the food"
// entry point: the steps EXPAND that food's own prep text for the stage
// (wash / cook / cut / serve / cool to a safe temperature) and repeat its
// chokingNotes caution wherever it applies. They never introduce guidance the
// food row does not already carry, and they never contradict it.
//
// Conventions:
//  - slug   `simple-<food slug with dashes>`; title `Simple <lowercase name>`
//  - minAgeMonths mirrors the food's own (every food is 6 since ledger 1179)
//  - ironFocus is false everywhere — the read path derives it from the
//    ingredient's ironLevel, so a curated claim would only duplicate that
//  - variants cover every stage the food allows: a 6-month food gets 6/9/12
//  - extraIngredients appear only where the food's prep text calls for one
//    (thinning liquid, a little oil, something to moisten toast)
//
// Cook detail (ledger item 265). Every step that cooks states the method, a
// temperature, a time RANGE, and the doneness cue that actually settles it:
//  - ovens in °F with °C in parentheses; stovetop as "over medium heat" style
//    with a pan cue where it helps
//  - meat/poultry/fish/egg cite the USDA/FDA safe minimum internal temperature
//    (ground/well-done beef 160°F/71°C, poultry 165°F/74°C, fish and shrimp
//    145°F/63°C or opaque and flaking, eggs until yolk and white are firm,
//    egg-set dishes 160°F/71°C, reheated leftovers 165°F/74°C)
//  - produce uses "fork-tender" / "mashes easily between two fingers", matching
//    the food's own prep wording; pasta at 6 months is al dente then a few
//    minutes more, per the wheat-pasta prep text
//  - foods served raw (banana, avocado, yogurt, cheese, nut butters, tahini,
//    soft fruit, canned tuna, every seed and every ground nut) get NO cook
//    step — not even the word "toast", which the guard reads as a cook verb
// Sources: .workflow/scratch/recipe-detail/sources.md
export const basicRecipes: RecipeSeed[] = [
  {
    slug: 'simple-beef',
    title: 'Simple beef',
    minAgeMonths: 6,
    prepMinutes: 20,
    ironFocus: false,
    ingredients: [{ foodSlug: 'beef', quantityNote: '55g (2oz) lean beef — a thin-cut steak or lean ground beef' }],
    extraIngredients: [{ name: 'olive oil or a spoonful of the cooking liquid, to moisten' }],
    variants: {
      '6': {
        textureNote: 'A finger-length strip of well-done beef cut along the grain, or a moist pile of beef minced very finely.',
        steps: [
          'Cook the beef well-done with no added salt — pan-fry a thin steak over medium heat for 4-5 minutes a side, or shape ground beef into a thin patty and bake it at 350°F (180°C) for 20-25 minutes — until a thermometer in the thickest part reads 160°F (71°C) and no pink remains.',
          'Rest it for 3-5 minutes, then cut a finger-length strip along the grain so it holds together, or mince it very finely.',
          'Moisten the strip or the finely minced pieces with a little olive oil or cooking liquid so it is never dry or stringy.',
          'Dense or dry meat is hard to gum into a swallowable piece, so keep it moist and tender and shred it finely against the grain if it feels tough.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Finger-length strips of well-done beef cut along the grain, or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Cook the beef well-done over medium heat, about 4-5 minutes a side, until it reads 160°F (71°C) with no pink left, then rest it for 3-5 minutes until it is cool enough to handle.',
          'Cut it into finger-length strips along the grain, or finely chop or shred it into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Stir through a little olive oil or cooking liquid to moisten the pieces, so they are not dry and stringy.',
          'Serve at a safe temperature on a plate.',
        ],
      },
      '12': {
        textureNote: 'Small, soft bite-sized pieces of tender, slow-cooked beef.',
        steps: [
          'Choose a cut of beef that goes tender when slow-cooked and simmer it covered over low heat for 2-3 hours, or bake it at 325°F (160°C) for the same, until it is well past 160°F (71°C) and pulls apart easily with a fork.',
          'Dice it into small, soft bite-sized pieces baby can chew with emerging molars.',
          'Spoon over a little cooking liquid to moisten it so nothing is dry, and discard any tough or gristly bits.',
          'Serve at a safe temperature and let baby practice with fingers or a fork.',
        ],
      },
    },
  },
  {
    slug: 'simple-chicken-thigh',
    title: 'Simple chicken thigh',
    minAgeMonths: 6,
    prepMinutes: 25,
    ironFocus: false,
    ingredients: [{ foodSlug: 'chicken_thigh', quantityNote: '1 small boneless, skinless chicken thigh (about 55g)' }],
    extraIngredients: [{ name: 'olive oil or a spoonful of the cooking liquid, to moisten' }],
    variants: {
      '6': {
        textureNote: 'A finger-length strip of thoroughly cooked dark meat, or finely shredded thigh moistened so it is not dry.',
        steps: [
          'Trim away any tough skin, fat, or gristle, and check the thigh carefully for small bones.',
          'Cook it thoroughly with no added salt — bake at 400°F (200°C) for 18-22 minutes, or poach at a bare simmer for 12-15 minutes — until a thermometer in the thickest part reads 165°F (74°C) and the juices run clear.',
          'Rest it for 5 minutes, then cut a finger-length strip of the dark meat, or shred it finely, and moisten with a little olive oil or cooking liquid.',
          'Check once more for small bones as you plate it.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Finger-length strips, or small bite-sized shredded or chopped pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Bake the trimmed thigh at 400°F (200°C) for 18-22 minutes, until it reads 165°F (74°C) all the way through, then rest it for 5 minutes until it is cool enough to handle.',
          'Cut it into finger-length strips, or shred or chop it into small bite-sized pieces (no bigger than ½ inch) for pincer practice, feeling for any small bones as you go.',
          'Moisten with a little olive oil or cooking liquid so the pieces are not dry.',
          'Serve at a safe temperature for baby to self-feed.',
        ],
      },
      '12': {
        textureNote: 'Small, soft bite-sized dice of thoroughly cooked thigh.',
        steps: [
          'Bake the trimmed thigh at 400°F (200°C) for 18-22 minutes, until it reads 165°F (74°C) with clear juices, and rest it for 5 minutes.',
          'Dice it into small, soft bite-sized pieces, discarding any tough skin, fat, or gristle, and moisten with a little olive oil or cooking liquid.',
          'Check the pieces for small bones one last time before they reach the plate.',
          'Serve at a safe temperature with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-salmon',
    title: 'Simple salmon',
    minAgeMonths: 6,
    prepMinutes: 15,
    ironFocus: false,
    ingredients: [{ foodSlug: 'salmon', quantityNote: '55g (2oz) skinless salmon fillet' }],
    variants: {
      '6': {
        textureNote: 'A soft, finger-length piece of just-cooked salmon, flaked and checked bone by bone.',
        steps: [
          'Bake the salmon at 375°F (190°C) for 10-12 minutes, or poach it at a bare simmer for 8-10 minutes, until it is opaque right through and flakes under gentle pressure — 145°F (63°C) on a thermometer.',
          'Run your fingers through every flake to feel for pin bones and remove them all — a missed bone is a real hazard, even in a pre-deboned fillet.',
          'Press the checked flakes gently back together into a soft, finger-length piece baby can hold.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'A soft finger-length piece of flaked salmon, or small bite-sized flakes (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Bake the salmon at 375°F (190°C) for 10-12 minutes, until it is opaque and separates easily with a fork at 145°F (63°C), then flake it.',
          'Re-check every flake by feel for stray pin bones, then press some into a soft finger-length piece, or leave small bite-sized flakes (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature and serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized flakes, or a small piece of fillet for baby to pick apart.',
        steps: [
          'Bake the salmon at 375°F (190°C) for 10-12 minutes, until opaque and flaking at 145°F (63°C), then let it cool to a safe temperature.',
          'Flake it into small bite-sized pieces, or leave a small piece of fillet for baby to pick apart.',
          'Feel through the fish for pin bones one last time — always check, even from a deboned fillet.',
          'Serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-sardines',
    title: 'Simple sardines',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'sardines', quantityNote: '1-2 boneless sardines canned in water' }],
    variants: {
      '6': {
        textureNote: 'A soft mashed pile of boneless sardines, smooth enough to scoop from a pre-loaded spoon.',
        steps: [
          'Look for boneless sardines canned in water — already cooked in the can, so nothing here needs heat — and drain them well.',
          'Check by feel for any remaining small, soft bones — boneless varieties can still hide one.',
          'Mash thoroughly with a fork until no lumps or firm pieces remain.',
          'Serve as a soft mashed pile for dipping, or pre-load a spoon and hand it to baby.',
        ],
      },
      '9': {
        textureNote: 'Soft, small bite-sized flakes (no bigger than ½ inch) of sardine.',
        steps: [
          'Drain boneless sardines and double-check them by feel for any small bones.',
          'Flake them into soft, small bite-sized pieces (no bigger than ½ inch).',
          'Serve on a plate for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized flakes, family-style.',
        steps: [
          'Drain boneless sardines, checking once more for any small bones.',
          'Flake them into small bite-sized pieces.',
          'Serve with no added salt alongside whatever else is on the plate.',
        ],
      },
    },
  },
  {
    slug: 'simple-egg',
    title: 'Simple egg',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'egg', quantityNote: '1 whole egg' }],
    extraIngredients: [{ name: 'breast milk, formula, or water, to loosen', quantityNote: 'a splash of' }],
    variants: {
      '6': {
        textureNote: 'Well-cooked whole egg mashed and loosened, or a soft scrambled pile.',
        steps: [
          'Cook the whole egg fully — hard-boil it for 10-12 minutes from the boil, or scramble it over low heat for 3-4 minutes, stirring — until both the yolk and the white are firm with no runny egg left.',
          'Mash the cooked egg and loosen it with a little breast milk, formula, or water, or leave it as a soft scrambled pile.',
          'Cool to a safe temperature before it reaches baby.',
          'Serve on a pre-loaded spoon or as a small pile baby can scoop at.',
        ],
      },
      '9': {
        textureNote: 'Soft scrambled pieces, or firm omelet cut into strips, or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Cook the egg fully: scramble it over low heat for 3-4 minutes, or set a thin omelet in a lightly oiled pan over medium-low heat for 2-3 minutes a side, until the yolk and white are firm and the center reads 160°F (71°C).',
          'Cut the omelet into strips, or cut or break the egg into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature and serve on a plate.',
        ],
      },
      '12': {
        textureNote: 'Bite-sized omelet pieces, a halved hard-boiled egg, or scrambled egg.',
        steps: [
          'Cook the egg fully — an omelet over medium-low heat for 2-3 minutes a side, a hard-boiled egg for 10-12 minutes, or scrambled over low heat for 3-4 minutes — until the yolk and white are firm with no runny egg left.',
          'Cut an omelet into bite-sized pieces, or halve a hard-boiled egg.',
          'Serve at a safe temperature with no added salt, letting baby use fingers or a fork.',
        ],
      },
    },
  },
  {
    slug: 'simple-lentils',
    title: 'Simple lentils',
    minAgeMonths: 6,
    prepMinutes: 25,
    ironFocus: false,
    ingredients: [{ foodSlug: 'lentils', quantityNote: '1/4 cup dried red lentils (about 1/2 cup cooked)' }],
    extraIngredients: [{ name: 'water, for cooking and thinning' }],
    variants: {
      '6': {
        textureNote: 'A smooth, thinned lentil puree loose enough to scoop.',
        steps: [
          'Rinse the lentils, then simmer them in plenty of unsalted water over low heat for 15-20 minutes, until they collapse and mash easily against the side of the pan.',
          'Drain off the excess water and mash or blend until smooth.',
          'Thin with a little of the cooking water until the puree is scoopable rather than stiff.',
          'Cool to a safe temperature and serve on a pre-loaded spoon.',
        ],
      },
      '9': {
        textureNote: 'A soft lentil mash with some texture left in it.',
        steps: [
          'Simmer the rinsed lentils in plenty of unsalted water over low heat for 15-20 minutes, until they squash easily between two fingers, then drain them well.',
          'Mash lightly, leaving some texture rather than a smooth puree.',
          'Cool to a safe temperature and serve in a bowl with a spoon for baby to practice with.',
        ],
      },
      '12': {
        textureNote: 'Soft cooked lentils served in small spoonfuls.',
        steps: [
          'Simmer the rinsed lentils in plenty of unsalted water over low heat for 15-20 minutes, until soft, and drain them.',
          'Serve as-is in small spoonfuls, or stir them through whatever soup, stew, or grain bowl is on the table.',
          'Serve at a safe temperature with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-chickpeas',
    title: 'Simple chickpeas',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'chickpeas', quantityNote: '1/3 cup cooked or no-salt-added canned chickpeas' }],
    extraIngredients: [{ name: 'water or olive oil, to loosen', quantityNote: 'a little' }],
    variants: {
      '6': {
        textureNote: 'A smooth, mashed hummus-style chickpea spread — no whole chickpeas and no loose skins.',
        steps: [
          'Rinse no-salt-added canned chickpeas well, or soak dried chickpeas in plenty of cold water for 8-12 hours and pour the soaking water away.',
          'Warm the rinsed canned chickpeas over low heat for 2-3 minutes, or bring the soaked chickpeas to a full boil in fresh unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 45-60 minutes more, until one squashes easily between two fingers.',
          'Blend or mash them completely smooth, loosening with a little water or olive oil.',
          'Whole chickpeas and their loose skins are a choking risk at this age, so check the spread for any unblended piece or skin and remove it.',
          'Serve as a soft spread on a pre-loaded spoon, at room temperature or cooled to a safe temperature.',
        ],
      },
      '9': {
        textureNote: 'Lightly mashed chickpeas, or each one squeezed out of its skin and flattened between your fingers.',
        steps: [
          'Rinse no-salt-added canned chickpeas well, or soak dried chickpeas in cold water for 8-12 hours and pour the soaking water away.',
          'Warm the rinsed canned chickpeas over low heat for 2-3 minutes, or bring the soaked chickpeas to a full boil in fresh unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 45-60 minutes more, until each squashes easily between two fingers.',
          'Mash lightly for some texture, loosening with a little water or olive oil, or squeeze each chickpea out of its skin and flatten it between your fingers.',
          'Never leave a whole, round chickpea on the plate — always mash, squash flat, or blend.',
          'Serve at a safe temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Chickpeas squashed flat between finger and thumb one by one, or fully blended into hummus.',
        steps: [
          'Rinse no-salt-added canned chickpeas well, or soak dried chickpeas in cold water for 8-12 hours and pour the soaking water away.',
          'Warm the rinsed canned chickpeas over low heat for 2-3 minutes, or bring the soaked chickpeas to a full boil in fresh unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 45-60 minutes more, until soft.',
          'Squash each one flat between finger and thumb before it goes on the plate, or blend them fully into hummus or a mild curry, loosening with a little water or olive oil.',
          'Round, firm whole chickpeas stay a choking hazard, so squash or blend rather than serving them whole.',
          'Serve at a safe temperature with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-black-beans',
    title: 'Simple black beans',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'black_beans', quantityNote: '1/3 cup cooked or no-salt-added canned black beans' }],
    extraIngredients: [{ name: 'water, to loosen the mash', quantityNote: 'a little' }],
    variants: {
      '6': {
        textureNote: 'Well-mashed black beans with no whole, round bean left.',
        steps: [
          'Rinse no-salt-added canned black beans well, or soak dried black beans in plenty of cold water for 8-12 hours and pour the soaking water away.',
          'Warm the rinsed canned beans over low heat for 2-3 minutes, or bring the soaked beans to a full boil in fresh unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 60-90 minutes more, until one squashes easily between two fingers.',
          'Mash them well, squashing every bean flat so no whole, round bean remains — whole beans can be firm enough to pose a choking risk.',
          'Loosen with a little water if the mash is stiff.',
          'Cool to a safe temperature and serve on a pre-loaded spoon.',
        ],
      },
      '9': {
        textureNote: 'Lightly mashed or individually squashed beans with some soft texture left.',
        steps: [
          'Rinse no-salt-added canned black beans well, or soak dried black beans in cold water for 8-12 hours and pour the soaking water away.',
          'Warm the rinsed canned beans over low heat for 2-3 minutes, or bring the soaked beans to a full boil in fresh unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 60-90 minutes more, until they are very soft.',
          'Mash lightly, or squash each bean flat between your fingers, leaving some soft texture.',
          'Loosen with a little water if the mash is stiff.',
          'Squash or mash rather than serving beans fully whole and round.',
          'Serve at a safe temperature for baby to pick up.',
        ],
      },
      '12': {
        textureNote: 'Whole cooked beans soft enough to squash easily between two fingers.',
        steps: [
          'Rinse no-salt-added canned black beans well, or soak dried black beans in cold water for 8-12 hours and pour the soaking water away.',
          'Warm the rinsed canned beans over low heat for 2-3 minutes, or bring the soaked beans to a full boil in fresh unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 60-90 minutes more, until one squashes easily between two fingers — test one before serving.',
          'Serve them soft and whole in a bowl, or mixed through rice or another soft food.',
          'If any bean still feels firm, squash it flat before it goes on the plate.',
          'Serve at a safe temperature with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-kidney-beans',
    title: 'Simple kidney beans',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [
      { foodSlug: 'kidney_beans', quantityNote: '1/3 cup no-salt-added canned kidney beans, or dried beans soaked and boiled as below' },
    ],
    variants: {
      '6': {
        textureNote: 'Well-mashed kidney beans, with no whole bean or large piece of skin left.',
        steps: [
          'Rinse no-salt-added canned kidney beans well, or soak dried kidney beans in plenty of water for at least 5 hours (or overnight) and pour the soaking water away — never cook dried kidney beans in a slow cooker.',
          'Boil the soaked beans hard in fresh water for at least 30 minutes, then simmer over low heat for 30-60 minutes more, until one squashes easily between two fingers — or warm the rinsed canned beans in a pan over low heat for 2-3 minutes.',
          'Mash the kidney beans well, squashing every bean flat so no whole bean or large piece of skin is left, and loosen the mash with a little of the cooking water if it is stiff.',
          'Cool to a safe temperature and serve on a pre-loaded spoon, with no added salt.',
        ],
      },
      '9': {
        textureNote: 'Kidney beans squashed flat or lightly mashed, with some soft texture left.',
        steps: [
          'Rinse no-salt-added canned kidney beans well, or soak dried kidney beans in plenty of water for at least 5 hours (or overnight) and pour the soaking water away — never cook dried kidney beans in a slow cooker.',
          'Boil the soaked beans hard in fresh water for at least 30 minutes, then simmer over low heat for 30-60 minutes more, until one squashes easily between two fingers — or warm the rinsed canned beans in a pan over low heat for 2-3 minutes.',
          'Squash each kidney bean flat between your fingers, or mash them lightly, leaving some soft texture for pincer-grasp practice.',
          'Cool to a safe temperature and serve on the tray, with no added salt.',
        ],
      },
      '12': {
        textureNote: 'Soft kidney beans, lightly squashed or halved, that give easily between two fingers.',
        steps: [
          'Rinse no-salt-added canned kidney beans well, or soak dried kidney beans in plenty of water for at least 5 hours (or overnight) and pour the soaking water away — never cook dried kidney beans in a slow cooker.',
          'Boil the soaked beans hard in fresh water for at least 30 minutes, then simmer over low heat for 30-60 minutes more, until one squashes easily between two fingers — or warm the rinsed canned beans in a pan over low heat for 2-3 minutes.',
          'Squash each kidney bean lightly or cut it in half, since they are bigger than most beans, and serve them in a bowl or mixed through a soft food baby already eats.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-pinto-beans',
    title: 'Simple pinto beans',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'pinto_beans', quantityNote: '1/3 cup cooked or no-salt-added canned pinto beans' }],
    extraIngredients: [{ name: 'water, to loosen the mash', quantityNote: 'a little' }],
    variants: {
      '6': {
        textureNote: 'Well-mashed pinto beans, soft enough to scoop, with no whole, round bean left.',
        steps: [
          'Soak dried pinto beans in plenty of cold water for 8-12 hours, then pour the soaking water away and rinse them, or rinse no-salt-added canned pinto beans well in a colander.',
          'Bring the soaked beans to a full boil in fresh unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 1-2 hours, until one squashes easily between two fingers, or warm the rinsed canned beans over low heat for 2-3 minutes.',
          'Mash the pinto beans well, squashing every bean flat so no whole, round bean remains — whole beans can be firm enough to pose a choking risk.',
          'Loosen the mash with a little water if it is stiff, so it is soft and scoopable.',
          'Cool to a safe temperature and serve on a pre-loaded spoon, with no added salt.',
        ],
      },
      '9': {
        textureNote: 'Lightly mashed or individually squashed pinto beans with some soft texture left, for baby to pick up or scoop.',
        steps: [
          'Soak dried pinto beans in cold water for 8-12 hours and pour the soaking water away, or rinse no-salt-added canned pinto beans well.',
          'Bring the soaked beans to a full boil in fresh unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 1-2 hours, or warm rinsed canned beans over low heat for 2-3 minutes, until every bean is very soft.',
          'Mash the pinto beans lightly, or squash each bean flat between your fingers, leaving some soft texture.',
          'Loosen the mash with a little water if it is stiff.',
          'Cool to a safe temperature and serve on the tray for baby to pick up, with no added salt.',
        ],
      },
      '12': {
        textureNote: 'Whole cooked pinto beans soft enough to squash easily between two fingers, or a soft mash to scoop.',
        steps: [
          'Soak dried pinto beans in cold water for 8-12 hours and pour the soaking water away, or rinse no-salt-added canned pinto beans well.',
          'Bring the soaked beans to a full boil in fresh unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 1-2 hours, or warm rinsed canned beans over low heat for 2-3 minutes, until one squashes easily between two fingers.',
          'Serve the pinto beans soft and whole, mixed through rice or another soft food, and squash flat any bean that still feels firm.',
          'For a spread instead, mash a spoonful of the beans and loosen the mash with a little water.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    // Boil hard >=30 min, then simmer 30-60 min; the recipes say "fully cooked".
    slug: 'simple-white-beans',
    title: 'Simple white beans (cannellini)',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'white_beans', quantityNote: '1/3 cup cooked or no-salt-added canned white beans' }],
    extraIngredients: [{ name: 'water, to loosen the mash', quantityNote: 'a little' }],
    variants: {
      '6': {
        textureNote: 'Well-mashed white beans, soft enough to scoop, with no whole bean or loose skin left.',
        steps: [
          'Rinse no-salt-added canned white beans well in a colander, or soak dried white beans in plenty of cold water for 8-12 hours, then drain them and throw the soaking water away.',
          'Warm the rinsed canned beans over low heat for 2-3 minutes, or bring the soaked beans to a full boil in fresh unsalted water, boil them hard for at least 30 minutes, then simmer over low heat for 30-60 minutes more, until one squashes easily between two fingers — never cook dried beans in a slow cooker, which does not get hot enough.',
          'Mash the white beans well, squashing every bean flat so no whole bean remains — whole beans can be firm enough to pose a choking risk.',
          'Loosen the mash with a little water if it is stiff, so it is soft and scoopable.',
          'Cool to a safe temperature and serve on a pre-loaded spoon, with no added salt.',
        ],
      },
      '9': {
        textureNote: 'Lightly mashed or individually squashed white beans with some soft texture left, for baby to pick up or scoop.',
        steps: [
          'Rinse no-salt-added canned white beans well, or soak dried white beans in cold water for 8-12 hours, then drain them and throw the soaking water away.',
          'Warm the rinsed canned beans over low heat for 2-3 minutes, or bring the soaked beans to a full boil in fresh unsalted water, boil them hard for at least 30 minutes, then simmer over low heat for 30-60 minutes more, until every bean is very soft — never cook dried beans in a slow cooker.',
          'Mash the white beans lightly, or squash each bean flat between your fingers, leaving some soft texture.',
          'Loosen the mash with a little water if it is stiff.',
          'Cool to a safe temperature and serve on the tray for baby to pick up, with no added salt.',
        ],
      },
      '12': {
        textureNote: 'Whole cooked white beans soft enough to squash easily between two fingers, or a soft mash to scoop.',
        steps: [
          'Rinse no-salt-added canned white beans well, or soak dried white beans in cold water for 8-12 hours, then drain them and throw the soaking water away.',
          'Warm the rinsed canned beans over low heat for 2-3 minutes, or bring the soaked beans to a full boil in fresh unsalted water, boil them hard for at least 30 minutes, then simmer over low heat for 30-60 minutes more, until one squashes easily between two fingers — never cook dried beans in a slow cooker.',
          'Serve the white beans soft and whole, and squash flat any bean that still feels firm — cannellini are big beans.',
          'For a spread instead, mash a spoonful of the beans and loosen the mash with a little water.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-butter-beans',
    title: 'Simple butter beans (lima beans)',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [
      { foodSlug: 'butter_beans', quantityNote: '1/3 cup no-salt-added canned butter beans (lima beans), or dried beans soaked and boiled as below' },
    ],
    extraIngredients: [{ name: 'water, to loosen the mash', quantityNote: 'a little' }],
    variants: {
      '6': {
        textureNote: 'Smooth, well-mashed butter beans with no whole bean or loose skin left, soft enough to scoop.',
        steps: [
          'Rinse no-salt-added canned butter beans (also sold as lima beans) well, or soak dried butter beans in plenty of cold water for 8-12 hours and pour the soaking water away — they are never served raw.',
          'Bring the soaked beans to a full boil in plenty of fresh, unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 45-60 minutes more, until one squashes easily between two fingers — or warm the rinsed canned beans in a pan over low heat for 2-3 minutes.',
          'Mash the butter beans well, squashing every bean flat and picking out any loose skins, so no whole bean is left.',
          'Loosen the mash with a little water if it is stiff, so it is soft and scoopable.',
          'Cool to a safe temperature and serve on a pre-loaded spoon, with no added salt.',
        ],
      },
      '9': {
        textureNote: 'Butter beans squashed flat between your fingers or lightly mashed, with some soft texture left.',
        steps: [
          'Rinse no-salt-added canned butter beans well, or soak dried butter beans in plenty of cold water for 8-12 hours and pour the soaking water away — they are never served raw.',
          'Bring the soaked beans to a full boil in plenty of fresh, unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 45-60 minutes more, until one squashes easily between two fingers — or warm the rinsed canned beans in a pan over low heat for 2-3 minutes.',
          'Squash each butter bean flat between your fingers, or mash them lightly, leaving some soft texture for pincer-grasp practice.',
          'Loosen any mash with a little water if it is stiff.',
          'Cool to a safe temperature and serve on the tray, with no added salt.',
        ],
      },
      '12': {
        textureNote: 'Soft butter beans, lightly squashed, that give easily between two fingers, or a soft mash to scoop.',
        steps: [
          'Rinse no-salt-added canned butter beans well, or soak dried butter beans in plenty of cold water for 8-12 hours and pour the soaking water away.',
          'Bring the soaked beans to a full boil in plenty of fresh, unsalted water, boil them hard for at least 10 minutes, then simmer over low heat for 45-60 minutes more, until one squashes easily between two fingers — or warm the rinsed canned beans in a pan over low heat for 2-3 minutes.',
          'Squash each butter bean lightly, since they are big beans, and serve them in a bowl or mixed through a soft food baby already eats.',
          'For a spread instead, mash a spoonful of the beans and loosen the mash with a little water.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-edamame',
    title: 'Simple edamame',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'edamame', quantityNote: '1/3 cup frozen shelled edamame, with no added salt' }],
    variants: {
      '6': {
        textureNote: 'Smooth, well-mashed edamame with no whole bean or loose skin left, soft enough to scoop.',
        steps: [
          'Boil the frozen shelled edamame in a small pan of unsalted water for 6-8 minutes, until one squashes easily between two fingers.',
          'Drain, keeping a little of the cooking water, then blend or mash the edamame until smooth, with no whole bean or loose skin left — whole edamame is firm, round, and slippery, a choking hazard at this age.',
          'Loosen the mash with a spoonful of the cooking water if it is stiff, so it is soft and scoopable.',
          'Cool to a safe temperature and serve on a pre-loaded spoon, with no added salt.',
        ],
      },
      '9': {
        textureNote: 'Edamame beans each smashed flat or split in half, soft enough for baby to pick up with a pincer grasp.',
        steps: [
          'Boil the frozen shelled edamame in a small pan of unsalted water for 6-8 minutes, until very soft, then drain.',
          'Smash each edamame bean flat with the back of a fork, or split it into its two halves along the seam and peel off the thin outer skin.',
          'Check that no whole, round bean is left on the plate.',
          'Cool to a safe temperature and serve on the tray for pincer-grasp self-feeding, with no added salt.',
        ],
      },
      '12': {
        textureNote: 'Tender edamame, every bean smashed flat or split in half, on its own or mixed through rice.',
        steps: [
          'Boil the frozen shelled edamame in unsalted water for 5-7 minutes, until tender and easily squashed between two fingers, then drain.',
          'Smash each edamame bean flat or split it in half before serving — whole beans stay a choking hazard, and the pods are never served.',
          'Serve them on their own or stirred through soft rice.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-tofu',
    title: 'Simple tofu',
    minAgeMonths: 6,
    prepMinutes: 12,
    ironFocus: false,
    ingredients: [{ foodSlug: 'tofu', quantityNote: '1/4 block (about 60g) firm tofu' }],
    extraIngredients: [{ name: 'oil for the pan', quantityNote: 'a little' }],
    variants: {
      '6': {
        textureNote: 'Finger-length strips of firm tofu, lightly pan-fried so they are easy to grip.',
        steps: [
          'Drain the firm tofu and pat it dry with a clean towel.',
          'Cut it into finger-length strips baby can hold with some poking out of the fist.',
          'Pan-fry the strips in a little oil over medium heat — wait until the oil shimmers before they go in — for 3-4 minutes a side, until the outside is firm and pale gold and the inside stays soft.',
          'Unfried tofu can be slippery, and that light crust is what helps little hands grip it.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Finger-length strips, or small bite-sized cubes (no bigger than ½ inch) for pincer practice, pan-fried or baked for grip.',
        steps: [
          'Drain and pat the tofu dry, then cut it into finger-length strips, or small bite-sized cubes (no bigger than ½ inch) for pincer practice.',
          'Pan-fry them in a little oil over medium heat for 2-3 minutes a side, or bake at 400°F (200°C) for 15-18 minutes, until the outside is dry and firm rather than slippery to hold.',
          'Cool to a safe temperature and serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized cubes, soft inside with a lightly crisp outside.',
        steps: [
          'Cut the drained, patted-dry tofu into small bite-sized cubes.',
          'Pan-fry in a little oil over medium heat for 2-3 minutes a side, or coat lightly in crumbs and bake at 400°F (200°C) for 15-18 minutes, until the outside is lightly crisp and the inside stays soft.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-iron-fortified-oats',
    title: 'Simple iron-fortified oats',
    minAgeMonths: 6,
    prepMinutes: 8,
    ironFocus: false,
    ingredients: [{ foodSlug: 'iron_fortified_oats', quantityNote: '3 tablespoons iron-fortified baby oat cereal' }],
    extraIngredients: [{ name: 'breast milk, formula, or water' }],
    variants: {
      '6': {
        textureNote: 'A smooth, thinned oatmeal loose enough to drip slowly off a spoon.',
        steps: [
          'Stir the oat cereal into breast milk, formula, or water in a small pan and cook over low heat for 1-2 minutes, stirring, just until warm and smooth.',
          'Thin the oatmeal until it drips slowly off a spoon rather than sitting in a stiff lump.',
          'Stir well to release hot spots and cool to a safe temperature.',
          'Serve on a pre-loaded spoon and let baby bring it to their mouth.',
        ],
      },
      '9': {
        textureNote: 'A thicker, spoonable oatmeal, or stirred into oat-based bites.',
        steps: [
          'Stir the oat cereal into a little less breast milk, formula, or water in a small pan and cook over low heat for 1-2 minutes, stirring, to a thicker, spoonable consistency.',
          'Keep it thick enough to stay on the spoon rather than run off it.',
          'Stir well to release hot spots, cool to a safe temperature, and serve in a bowl with a spoon for baby to practice self-feeding.',
        ],
      },
      '12': {
        textureNote: 'A thick, family-style oatmeal.',
        steps: [
          'Stir the oat cereal into breast milk, formula, or water in a small pan and cook over low heat for 1-2 minutes, adding liquid a splash at a time, until thick and family-style.',
          'Stir well to release hot spots and cool to a safe temperature.',
          'Serve unsweetened with a spoon — no added sugar, and no honey before 12 months.',
        ],
      },
    },
  },
  {
    slug: 'simple-spinach',
    title: 'Simple spinach',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'spinach', quantityNote: '1 large handful of fresh spinach leaves' }],
    variants: {
      '6': {
        textureNote: 'Cooked spinach chopped very finely and stirred through a mash or another soft food — never a whole leaf.',
        steps: [
          'Wash the spinach well, then steam it for 2-3 minutes, or wilt it in a covered pan over medium heat for 1-2 minutes, until the leaves are dark and completely limp.',
          'Squeeze out the excess water and chop it very finely.',
          'Whole cooked leaves are slippery and hard to chew, so always chop finely rather than serving leaves whole.',
          'Stir the chopped spinach through a soft food baby is already eating — a mash, a soft grain, or egg — and serve at a safe temperature.',
        ],
      },
      '9': {
        textureNote: 'Finely chopped cooked spinach folded through a mash, a fritter, or another soft food.',
        steps: [
          'Steam the washed spinach for 2-3 minutes, or wilt it over medium heat for 1-2 minutes, until completely limp, then squeeze it dry.',
          'Chop it finely — still no whole leaves.',
          'Mix it into a mash, an egg dish, or a fritter so baby can pick the pieces up.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '12': {
        textureNote: 'Chopped wilted spinach as a small side, or mixed through the dish.',
        steps: [
          'Wash the spinach and wilt it over medium heat for 1-2 minutes, until limp, then squeeze out the water.',
          'Chop it and serve as a small side, or stir it through the rest of the meal.',
          'Keep it cut rather than serving whole leaves, and serve at a safe temperature.',
        ],
      },
    },
  },
  {
    slug: 'simple-quinoa',
    title: 'Simple quinoa',
    minAgeMonths: 6,
    prepMinutes: 20,
    ironFocus: false,
    ingredients: [{ foodSlug: 'quinoa', quantityNote: '1/4 cup dry quinoa (about 3/4 cup cooked)' }],
    extraIngredients: [{ name: 'water, for cooking' }],
    variants: {
      '6': {
        textureNote: 'Soft, sticky quinoa mashed lightly and pressed into a patty rather than served as loose grains.',
        steps: [
          'Rinse the quinoa, then simmer it in water, covered, over low heat for 15-18 minutes — a few minutes past the usual time — until the grains burst and are very soft.',
          'Let it cool slightly, then mash it lightly and press it firmly into a soft patty shape.',
          'Loose cooked grains are small, scatter easily, and are hard for little hands, so serve the patty rather than a pile of grains.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Soft loose grains for pincer-grasp practice, or small pressed bites.',
        steps: [
          'Simmer the rinsed quinoa in water, covered, over low heat for 15 minutes, then rest it off the heat for 5 minutes and fluff it with a fork — every grain should be soft and translucent.',
          'Serve a small pile of loose grains for pincer-grasp practice, or press some into small bites.',
          'Cool to a safe temperature before serving.',
        ],
      },
      '12': {
        textureNote: 'Soft cooked grains, or small pressed bites, served alongside the rest of the meal.',
        steps: [
          'Simmer the rinsed quinoa, covered, over low heat for 15 minutes, then rest it off the heat for 5 minutes until the grains are soft and the water is absorbed.',
          'Cool it to a safe temperature.',
          'Serve as soft cooked grains alongside the other foods on the plate, or press some into small bites, with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-broccoli',
    title: 'Simple broccoli',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'broccoli', quantityNote: '2-3 broccoli florets' }],
    variants: {
      '6': {
        textureNote: 'Whole steamed florets soft enough to mash between two fingers, with a bit of stem as a handle.',
        steps: [
          'Wash the broccoli and trim it into florets, keeping a bit of stem on each as a handle.',
          'Steam over boiling water for 8-10 minutes, until a floret mashes easily between two fingers — raw or under-cooked broccoli is fibrous and hard to chew.',
          'Test one floret between your fingers before serving; if it resists, steam it for 2-3 minutes more.',
          'Cool to a safe temperature and hand baby a whole floret to hold by the stem.',
        ],
      },
      '9': {
        textureNote: 'Whole soft florets with a bit of stem to hold, or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Steam the washed broccoli florets for 8-10 minutes, until they mash easily between two fingers.',
          'Serve them whole with a bit of stem to hold, or cut some into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized florets, steamed or roasted tender.',
        steps: [
          'Steam the washed broccoli florets for 8-10 minutes, or roast them at 400°F (200°C) for 18-20 minutes, until fork-tender.',
          'Cut them into small bite-sized florets.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-cauliflower',
    title: 'Simple cauliflower',
    minAgeMonths: 6,
    prepMinutes: 15,
    ironFocus: false,
    ingredients: [{ foodSlug: 'cauliflower', quantityNote: '2-3 large cauliflower florets' }],
    variants: {
      '6': {
        textureNote: 'Large whole steamed florets soft enough to mash between two fingers, with a bit of stem as a handle.',
        steps: [
          'Wash the cauliflower and cut it into large florets, keeping a bit of stem on each as a handle.',
          'Steam over boiling water for 8-10 minutes, until a floret mashes easily between two fingers — raw or under-cooked cauliflower is firm and hard to chew.',
          'Test one floret between your fingers before serving, and keep steaming until it mashes easily if it resists; halve any small, round floret lengthwise so it is not ball-shaped.',
          'Cool to a safe temperature and hand baby a whole floret to hold by the stem.',
        ],
      },
      '9': {
        textureNote: 'Whole soft florets with a bit of stem to hold, or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Wash the cauliflower, cut it into florets, and steam them over boiling water for 8-10 minutes, until they mash easily between two fingers.',
          'Serve them whole with a bit of stem to hold, or cut some into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized florets, steamed or roasted tender.',
        steps: [
          'Wash the cauliflower and cut it into florets, then steam them for 8-10 minutes, or roast them at 400°F (200°C) for 25-30 minutes, until fork-tender and just golden on top.',
          'Trim off any crispy or burnt edges from roasted florets, then cut them into small bite-sized florets, or pre-load a fork with a soft piece for baby to practice with.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-bell-pepper',
    title: 'Simple bell pepper',
    minAgeMonths: 6,
    prepMinutes: 15,
    ironFocus: false,
    ingredients: [{ foodSlug: 'bell_pepper', quantityNote: '1/2 bell pepper' }],
    variants: {
      '6': {
        textureNote: 'Soft roasted or steamed strips with any tough skin removed.',
        steps: [
          'Wash the pepper, remove the stem, seeds, and white pith, and cut it into finger-length strips.',
          'Roast the strips at 425°F (220°C) for 15-20 minutes, or steam them for 8-10 minutes, until they are soft and the skin wrinkles and blisters.',
          'Peel away any tough or papery skin before serving — raw pepper skin is tough and hard to bite through.',
          'Cool to a safe temperature and serve as a finger-length strip.',
        ],
      },
      '9': {
        textureNote: 'Soft finger-length strips of cooked pepper, or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Roast deseeded pepper strips at 425°F (220°C) for 15-20 minutes, or steam them for 8-10 minutes, until soft, then peel off any tough skin.',
          'Serve the strips, or cut some into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature and serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Softened cooked pieces, or thin raw strips cut small once chewing is confident.',
        steps: [
          'Roast the deseeded pepper at 425°F (220°C) for 15-20 minutes, or steam it for 8-10 minutes, until softened, and peel off any tough skin.',
          'Cut it into small pieces; once baby is chewing confidently, thin raw strips cut small can be offered too.',
          'Serve cooled to a safe temperature or at room temperature.',
        ],
      },
    },
  },
  {
    slug: 'simple-strawberry',
    title: 'Simple strawberry',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'strawberry', quantityNote: '2-3 ripe strawberries' }],
    variants: {
      '6': {
        textureNote: 'Lengthwise quarters or a smooth mash — never a whole or halved berry.',
        steps: [
          'Wash the strawberries and pull off the green hull — ripe strawberries are served raw, with no cooking at all.',
          'Quarter each berry lengthwise, or mash it well — a whole or halved strawberry can be round enough to block an airway.',
          'Check that no round or half-berry shape is left on the plate.',
          'Serve at room temperature.',
        ],
      },
      '9': {
        textureNote: 'Lengthwise quarters or a fine dice, with no round shape left.',
        steps: [
          'Wash and hull the strawberries.',
          'Quarter them lengthwise or dice them finely so no round or half-berry shape remains.',
          'Serve at room temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Quartered lengthwise or thinly sliced, still never whole.',
        steps: [
          'Wash and hull the strawberries.',
          'Quarter them lengthwise or slice them thinly, always avoiding a whole round berry shape.',
          'Serve at room temperature.',
        ],
      },
    },
  },
  {
    slug: 'simple-orange',
    title: 'Simple orange',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'orange', quantityNote: '1 small orange (1-2 segments per serving)' }],
    variants: {
      '6': {
        textureNote: 'A single membrane-free segment split lengthwise, with all peel, pith, and seeds gone.',
        steps: [
          'Peel the orange and pull the segments apart — orange is served raw, so no cooking is needed.',
          'Strip every bit of peel, white pith, and membrane off one segment and pick out any seeds — tough membrane and seeds are the main hazard.',
          'Split the bare segment in half lengthwise so baby can hold it.',
          'Serve at room temperature.',
        ],
      },
      '9': {
        textureNote: 'Small, membrane-free segment pieces.',
        steps: [
          'Peel the orange and strip the membrane off each segment down to the juicy flesh.',
          'Pick out any seeds and cut the flesh into small pieces.',
          'Serve at room temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Membrane-free segments cut into smaller bite-sized pieces.',
        steps: [
          'Peel each orange segment down to the flesh and remove all seeds.',
          'Cut the flesh into smaller bite-sized pieces.',
          'Serve at room temperature.',
        ],
      },
    },
  },
  {
    slug: 'simple-kiwi',
    title: 'Simple kiwi',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'kiwi', quantityNote: '1 ripe kiwi' }],
    variants: {
      '6': {
        textureNote: 'Finger-length wedges of soft ripe kiwi, or a half for baby to scoop from.',
        steps: [
          'Choose a ripe kiwi that yields to gentle pressure, and wash the skin before cutting it.',
          'Peel it and cut it into finger-length wedges baby can hold, or halve it and let baby scoop with a spoon.',
          'Ripe kiwi needs no cooking — just check the flesh mashes easily between two fingers before serving.',
          'Serve at room temperature.',
        ],
      },
      '9': {
        textureNote: 'Finger-length wedges of ripe kiwi, or small bite-sized dice (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Wash and peel the ripe kiwi.',
          'Cut it into finger-length wedges, or dice it into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Serve at room temperature for pincer-grasp self-feeding, with water in an open cup alongside.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces of ripe kiwi.',
        steps: [
          'Wash and peel the ripe kiwi.',
          'Dice it into small bite-sized pieces.',
          'Serve at room temperature for baby to practice with a fork.',
        ],
      },
    },
  },
  {
    slug: 'simple-mango',
    title: 'Simple mango',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'mango', quantityNote: '1/2 ripe mango' }],
    variants: {
      '6': {
        textureNote: 'Finger-length strips of fully ripe mango.',
        steps: [
          'Choose a fully ripe mango — firm, underripe pieces can be slippery and harder to gum.',
          'Wash and peel it, then cut the flesh away from the pit; ripe mango is served raw.',
          'Cut the flesh into finger-length strips baby can hold and gnaw on.',
          'Serve at room temperature.',
        ],
      },
      '9': {
        textureNote: 'Finger-length strips of fully ripe mango, or small bite-sized dice (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Peel a fully ripe mango and cut the flesh off the pit.',
          'Cut it into finger-length strips, or dice it into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Serve at room temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces of ripe mango.',
        steps: [
          'Peel a fully ripe mango and cut it off the pit.',
          'Dice it into small bite-sized pieces.',
          'Serve at room temperature.',
        ],
      },
    },
  },
  {
    slug: 'simple-tomato',
    title: 'Simple tomato',
    minAgeMonths: 6,
    prepMinutes: 8,
    ironFocus: false,
    ingredients: [{ foodSlug: 'tomato', quantityNote: '1 small tomato' }],
    variants: {
      '6': {
        textureNote: 'Soft cooked tomato mashed, or a small raw tomato quartered lengthwise.',
        steps: [
          'Wash the tomato, then either simmer it over medium-low heat for 8-10 minutes, until it collapses and mashes easily between two fingers, or keep it raw.',
          'Slip off the skin — a 30-second dip in just-boiled water loosens it — and scoop out the seeds if they are large.',
          'Mash the cooked flesh, or if you are serving it raw, quarter the tomato lengthwise — a whole or halved tomato is a classic choking hazard because of its round, slippery shape and skin.',
          'Serve cooled to a safe temperature or at room temperature, never whole or halved.',
        ],
      },
      '9': {
        textureNote: 'Lengthwise quarters with tough skin removed, or soft cooked dice.',
        steps: [
          'Wash the tomato and remove any tough skin.',
          'Quarter it lengthwise — never whole or halved — or simmer it over medium-low heat for 8-10 minutes, until soft, and dice it.',
          'Serve cooled to a safe temperature if simmered, or at room temperature, for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Lengthwise quarters or a small dice.',
        steps: [
          'Wash the tomato and peel it if the skin is tough.',
          'Quarter it lengthwise, or dice it into small bite-sized pieces; to serve it soft instead, simmer the dice over medium-low heat for 8-10 minutes, until it collapses.',
          'Serve cooled to a safe temperature if simmered, or at room temperature, with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-sweet-potato',
    title: 'Simple sweet potato',
    minAgeMonths: 6,
    prepMinutes: 20,
    ironFocus: false,
    ingredients: [{ foodSlug: 'sweet_potato', quantityNote: '1 small sweet potato' }],
    variants: {
      '6': {
        textureNote: 'A finger-length wedge cooked until it mashes easily between two fingers.',
        steps: [
          'Wash and peel the sweet potato and cut it into thick, finger-length wedges.',
          'Steam or boil for 12-15 minutes, or roast at 400°F (200°C) for 25-30 minutes, until a wedge mashes easily between two fingers.',
          'Test one wedge between your fingers before serving; if it resists, cook it for 5 minutes more.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Finger-length wedges, or small bite-sized cubes (no bigger than ½ inch) for pincer practice, cooked until they mash easily between two fingers.',
        steps: [
          'Peel the sweet potato and cut it into finger-length wedges, or into small cubes (no bigger than ½ inch) for pincer practice.',
          'Steam or boil wedges for 12-15 minutes, or cubes for 10-12 minutes, until a piece mashes easily between two fingers.',
          'Test one piece between your fingers before serving; if it resists, cook it for 5 minutes more.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces, roasted or mashed.',
        steps: [
          'Peel and dice the sweet potato, then roast it at 400°F (200°C) for 20-25 minutes, or steam it for 10-12 minutes, until fork-tender.',
          'Serve it as small bite-sized pieces, or mash it if baby prefers a spoon.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-butternut-squash',
    title: 'Simple butternut squash',
    minAgeMonths: 6,
    prepMinutes: 25,
    ironFocus: false,
    ingredients: [{ foodSlug: 'butternut_squash', quantityNote: '1 thick slice (about 1 cup cubed) butternut squash' }],
    variants: {
      '6': {
        textureNote: 'A finger-length wedge cooked until it mashes easily between two fingers.',
        steps: [
          'Peel and deseed the squash and cut it into thick, finger-length wedges.',
          'Steam for 12-15 minutes, or roast at 400°F (200°C) for 25-30 minutes, until a wedge mashes easily between two fingers.',
          'Test one wedge between your fingers before serving; if it resists, cook it for 5 minutes more.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Finger-length wedges, or small bite-sized cubes (no bigger than ½ inch) for pincer practice, cooked until they mash easily between two fingers.',
        steps: [
          'Peel and deseed the squash and cut it into finger-length wedges, or into small cubes (no bigger than ½ inch) for pincer practice.',
          'Steam wedges for 12-15 minutes, or cubes for 10-12 minutes, until a piece mashes easily between two fingers.',
          'Test one piece between your fingers before serving; if it resists, cook it for 5 minutes more.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces of tender squash.',
        steps: [
          'Peel, deseed, and dice the squash, then roast it at 400°F (200°C) for 20-25 minutes, or steam it for 10-12 minutes, until fork-tender.',
          'Cut it into small bite-sized pieces.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-pumpkin',
    title: 'Simple pumpkin',
    minAgeMonths: 6,
    prepMinutes: 30,
    ironFocus: false,
    ingredients: [{ foodSlug: 'pumpkin', quantityNote: '1 thick slice (about 1 cup cubed) fresh pie pumpkin' }],
    variants: {
      '6': {
        textureNote: 'A finger-length wedge of pumpkin cooked until it mashes easily between two fingers.',
        steps: [
          'Peel the pumpkin, scoop out every seed and the stringy middle, and cut the pumpkin into thick, finger-length wedges.',
          'Steam the pumpkin for 12-15 minutes, or roast it at 400°F (200°C) for 25-30 minutes, until a wedge mashes easily between two fingers.',
          'Test one wedge between your fingers before serving; if it resists, cook it for 5 minutes more.',
          'Cool to a safe temperature and serve the pumpkin with no added salt.',
        ],
      },
      '9': {
        textureNote: 'Finger-length wedges, or small bite-sized soft cubes (no bigger than ½ inch) for pincer practice, cooked until they mash easily between two fingers.',
        steps: [
          'Peel the pumpkin, scoop out every seed and the stringy middle, and cut the pumpkin into finger-length wedges or small cubes (no bigger than ½ inch).',
          'Steam wedges for 12-15 minutes, or cubes for 8-10 minutes, until a piece of pumpkin mashes easily between two fingers.',
          'Test one piece between your fingers before serving; if it resists, cook it for 5 minutes more.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces of tender pumpkin.',
        steps: [
          'Peel, deseed, and dice the pumpkin, then roast it at 400°F (200°C) for 20-25 minutes, or steam it for 8-10 minutes, until fork-tender.',
          'Cut the pumpkin into small bite-sized pieces, checking that no seeds or stringy bits are left.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-peanut-butter',
    title: 'Simple peanut butter',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'peanut_butter', quantityNote: '1-2 teaspoons smooth peanut butter' }],
    extraIngredients: [{ name: 'warm water, breast milk, or formula, to thin' }],
    variants: {
      '6': {
        textureNote: 'Smooth peanut butter thinned until runny, on a spoon or in a very thin layer on a soft toast finger — never a thick spoonful.',
        steps: [
          'Measure 1-2 teaspoons of smooth peanut butter into a small bowl.',
          'Thin it with warm water, breast milk, or formula, stirring until it is runny rather than thick or sticky, and let it cool to a safe temperature before offering.',
          'Thick or sticky peanut butter is a serious choking hazard, so never serve a spoonful straight, and never whole or chopped peanuts.',
          'Offer the thinned mixture on a pre-loaded spoon, in a small amount.',
        ],
      },
      '9': {
        textureNote: 'Runny thinned peanut butter stirred through food, or spread very thinly.',
        steps: [
          'Thin smooth peanut butter with warm water, breast milk, or formula until it is runny, and let it cool to a safe temperature.',
          'Stir it into oatmeal or yogurt, or spread a very thin layer on banana or on a toast finger — toast the bread lightly, 1-2 minutes, and moisten it so it bends without snapping.',
          'Keep the layer thin — never a thick glob, and never a spoonful straight.',
          'Serve it to baby.',
        ],
      },
      '12': {
        textureNote: 'Thinned peanut butter used as a spread or dip, still never a thick layer.',
        steps: [
          'Thin smooth peanut butter with warm water until runny, let it cool to a safe temperature, then use it as a spread or a dip base.',
          'Keep any spread layer thin; thick spoonfuls and globs remain a choking hazard.',
          'Never offer whole or chopped nuts, at any age.',
        ],
      },
    },
  },
  {
    slug: 'simple-almond-butter',
    title: 'Simple almond butter',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'almond_butter', quantityNote: '1-2 teaspoons smooth almond butter' }],
    extraIngredients: [{ name: 'warm water, breast milk, or formula, to thin' }],
    variants: {
      '6': {
        textureNote: 'Smooth almond butter thinned until runny, on a spoon or in a very thin layer on a soft toast finger — never a thick spoonful.',
        steps: [
          'Measure 1-2 teaspoons of smooth almond butter into a small bowl.',
          'Thin it with warm water, breast milk, or formula, stirring until it is runny rather than thick or sticky. Let it cool to a safe temperature.',
          'Thick or sticky nut butter is a serious choking hazard, so never serve a spoonful straight, and never whole or chopped nuts.',
          'Offer the thinned mixture on a pre-loaded spoon, in a small amount.',
        ],
      },
      '9': {
        textureNote: 'Runny thinned almond butter stirred through food, or spread very thinly.',
        steps: [
          'Thin smooth almond butter with warm water, breast milk, or formula until it is runny, and give it a minute to cool to a safe temperature.',
          'Stir it into oatmeal or yogurt, or spread a very thin layer on soft fruit or on a toast finger — toast the bread lightly, 1-2 minutes, and moisten it so it bends without snapping.',
          'Keep the layer thin — never a thick glob, and never a spoonful straight.',
          'Serve it to baby.',
        ],
      },
      '12': {
        textureNote: 'Thinned almond butter used as a spread or dip, still never a thick layer.',
        steps: [
          'Thin smooth almond butter with warm water until runny, let it cool to a safe temperature, then use it as a spread or a dip base.',
          'Keep any spread layer thin; thick spoonfuls and globs remain a choking hazard.',
          'Never offer whole or chopped nuts, at any age.',
        ],
      },
    },
  },
  {
    slug: 'simple-tahini',
    title: 'Simple tahini',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'tahini', quantityNote: '1 teaspoon tahini' }],
    extraIngredients: [{ name: 'warm water, breast milk, or formula, to thin' }],
    variants: {
      '6': {
        textureNote: 'A teaspoon of tahini thinned until runny and drizzled in a light layer.',
        steps: [
          'Thin 1 teaspoon of tahini with warm water, breast milk, or formula, stirring until it is runny, then let it cool to a safe temperature.',
          'A thick layer of tahini can stick in the mouth, so thin it well and keep the layer light.',
          'Drizzle it thinly over a soft food baby is already eating, or spread it very thin on a toast finger — toast the bread lightly, 1-2 minutes, and moisten it until it bends.',
          'Offer it in a small amount.',
        ],
      },
      '9': {
        textureNote: 'Thinned tahini stirred through food, or spread in a thin layer.',
        steps: [
          'Thin the tahini with warm water, breast milk, or formula until it is runny, and let it cool to a safe temperature before serving.',
          'Stir it through oatmeal, yogurt, or vegetables, or spread it thinly on a toast finger toasted for 1-2 minutes and softened.',
          'Keep the layer thin rather than a thick paste.',
          'Serve it to baby.',
        ],
      },
      '12': {
        textureNote: 'Thinned tahini used as a dressing or dip base, kept thin rather than a paste.',
        steps: [
          'Thin the tahini with warm water until it pours, let it cool to a safe temperature, then use it as a dressing or a dip base.',
          'Keep the layer thin rather than a thick paste, which can stick in the mouth.',
          'Serve alongside soft vegetables or grains.',
        ],
      },
    },
  },
  {
    slug: 'simple-yogurt',
    title: 'Simple whole-milk yogurt',
    minAgeMonths: 6,
    prepMinutes: 3,
    ironFocus: false,
    ingredients: [{ foodSlug: 'yogurt', quantityNote: '2-3 tablespoons plain, unsweetened whole-milk yogurt' }],
    variants: {
      '6': {
        textureNote: 'Plain whole-milk yogurt on a pre-loaded spoon, thick enough for baby to dip fingers into.',
        steps: [
          'Spoon plain, unsweetened, pasteurized whole-milk yogurt into a small bowl — no added sugar, and no honey before 12 months.',
          'Serve it cold, or let it sit until it comes to room temperature, whichever baby prefers; yogurt needs no cooking.',
          'Pre-load a spoon and hand it over, or let baby dip fingers straight into the bowl.',
        ],
      },
      '9': {
        textureNote: 'Plain whole-milk yogurt eaten with a spoon, with mashed fruit stirred through if you like.',
        steps: [
          'Spoon plain, unsweetened whole-milk yogurt into a bowl.',
          'Stir through a little mashed fruit for flavor if you like.',
          'Serve cold or at room temperature, give baby the spoon, and let them practice scooping.',
        ],
      },
      '12': {
        textureNote: 'Plain whole-milk yogurt with soft diced fruit, if you like.',
        steps: [
          'Spoon plain whole-milk yogurt into a bowl.',
          'Stir through soft diced fruit if you like, keeping any round fruit quartered lengthwise.',
          'Serve cold or at room temperature with a spoon, unsweetened.',
        ],
      },
    },
  },
  {
    slug: 'simple-cheese',
    title: 'Simple cheese',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'cheese', quantityNote: '1 tablespoon of a mild, pasteurized cheese' }],
    variants: {
      '6': {
        textureNote: 'Finely grated cheese, or a very thin soft strip — never a firm cube.',
        steps: [
          'Look for a mild, pasteurized cheese such as mild cheddar or mozzarella — avoid unpasteurized and soft-ripened cheeses.',
          'Grate it finely, or cut a very thin, soft strip; firm cheese cubes are a choking hazard.',
          'Sprinkle the grated cheese over a food baby is already eating, or hand over the thin strip.',
          'Keep the portion small — cheese is salty.',
        ],
      },
      '9': {
        textureNote: 'Grated cheese, thin flat strips, or small bite-sized pieces (no bigger than ½ inch) torn from a thin slice — never cubes.',
        steps: [
          'Grate a mild pasteurized cheese, cut a thin slice into flat strips, or tear small bite-sized pieces (no bigger than ½ inch) from a thin slice.',
          'Never serve firm cubes — grate, shred, or cut thin strips instead.',
          'Serve a small amount for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized soft pieces or thin slices.',
        steps: [
          'Cut a mild pasteurized cheese into small bite-sized soft pieces or thin slices.',
          'Stay away from firm cubes, which remain a choking hazard.',
          'Serve a small portion alongside the rest of the meal.',
        ],
      },
    },
  },
  {
    slug: 'simple-wheat-toast',
    title: 'Simple wheat toast',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'wheat_toast', quantityNote: '1 slice of soft wheat bread' }],
    extraIngredients: [{ name: 'water, whole milk, or a thin smooth spread, to moisten', quantityNote: 'a little' }],
    variants: {
      '6': {
        textureNote: 'Soft, moistened toast fingers that bend without snapping.',
        steps: [
          'Toast a slice of wheat bread lightly, 1-2 minutes, until it is dry to the touch but still pale and flexible — not browned and brittle.',
          'Moisten it with a little water, milk, or a thin smooth spread so it softens and bends without snapping.',
          'Dry, hard toast can crumble into shards or feel scratchy going down, so keep moistening it until it bends without snapping.',
          'Cut it into finger-length strips and serve at a safe temperature.',
        ],
      },
      '9': {
        textureNote: 'Soft toast strips, or small bite-sized squares (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Toast the bread lightly, 1-2 minutes, then moisten it with a little water, milk, or a thin smooth spread so it is soft rather than dry and hard.',
          'Cut it into finger-length strips, or small bite-sized squares (no bigger than ½ inch) for pincer practice.',
          'Serve at a safe temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized toast squares or triangles.',
        steps: [
          'Toast the bread for 1-2 minutes, until just golden, and cut it into small bite-sized squares or triangles.',
          'Moisten it with a thin smooth spread if it is hard or crumbly.',
          'Serve at a safe temperature, plain or lightly topped, with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-wheat-pasta',
    title: 'Simple wheat pasta',
    minAgeMonths: 6,
    prepMinutes: 15,
    ironFocus: false,
    ingredients: [{ foodSlug: 'wheat_pasta', quantityNote: '1/3 cup dry pasta in a large shape (penne or fusilli)' }],
    variants: {
      '6': {
        textureNote: 'Large pasta shapes cooked well past al dente, soft enough to squash between two fingers.',
        steps: [
          'Boil a large pasta shape such as penne or fusilli in plenty of unsalted water, brought to a rolling boil over high heat.',
          'Cook it to al dente — usually 9-11 minutes — then give it 3-4 minutes more, well past al dente, until a piece squashes easily between two fingers.',
          'Drain it and rinse briefly under cool water until it is a safe temperature.',
          'Serve the shapes whole as a finger food, at a safe temperature.',
        ],
      },
      '9': {
        textureNote: 'Smaller soft shapes for pincer-grasp practice.',
        steps: [
          'Boil the pasta in unsalted water for 10-12 minutes, past al dente, until a piece squashes easily between two fingers, then drain it.',
          'Use smaller shapes, or cut the cooked shapes down, so baby can pick them up between finger and thumb.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '12': {
        textureNote: 'Soft cooked pasta, family-style.',
        steps: [
          'Boil the pasta in unsalted water for 9-11 minutes, until tender all the way through, then drain it.',
          'Serve it as-is, or mixed with a soft sauce or vegetables, with no added salt.',
          'Cool to a safe temperature before serving.',
        ],
      },
    },
  },
  {
    slug: 'simple-shrimp',
    title: 'Simple shrimp',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'shrimp', quantityNote: '3-4 raw peeled shrimp' }],
    variants: {
      // Ledger 1179: from 6 months, minced very finely into a soft mash
      // (official guidance: shellfish with other first foods, never raw).
      '6': {
        textureNote: 'Very finely minced, thoroughly cooked shrimp moistened into a soft mash to scoop — never a whole shrimp or round slices.',
        steps: [
          'Peel and devein the shrimp, pull off the tails, and rinse them well.',
          'Cook them thoroughly — simmer or pan-fry over medium heat for 3-4 minutes, turning once if pan-frying — until they are pink and opaque right through, 145°F (63°C). Take them off the heat as soon as they are done, since overcooked shrimp turns rubbery.',
          'Mince them very finely and moisten with a little warm water, breast milk, or formula so the shrimp is soft and scoopable, not dry — never serve a whole shrimp or round slices.',
          'Cool to a safe temperature and offer a small amount on a spoon, or stirred into a soft food baby already eats.',
        ],
      },
      '9': {
        textureNote: 'Finely chopped, small bite-sized pieces (no bigger than ½ inch) of thoroughly cooked shrimp — never a whole shrimp.',
        steps: [
          'Peel and devein the shrimp and rinse them well.',
          'Cook them thoroughly — simmer or pan-fry over medium heat for 3-4 minutes, turning once if pan-frying — until they are pearly and opaque right through, 145°F (63°C).',
          'Chop them finely into small bite-sized pieces (no bigger than ½ inch) — a whole or large shrimp piece is rubbery and hard to bite through.',
          'Cool to a safe temperature and serve fresh, in a small amount.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces of thoroughly cooked shrimp.',
        steps: [
          'Peel, devein, and rinse the shrimp, then cook them over medium heat for 3-4 minutes, until opaque and pearly at 145°F (63°C).',
          'Chop them into small bite-sized pieces rather than serving a whole shrimp, which can be rubbery and hard to bite through.',
          'Cool to a safe temperature and serve fresh, with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-avocado',
    title: 'Simple avocado',
    minAgeMonths: 6,
    prepMinutes: 3,
    ironFocus: false,
    ingredients: [{ foodSlug: 'avocado', quantityNote: '1/2 ripe avocado' }],
    extraIngredients: [{ name: 'oat flour for grip (optional)', quantityNote: 'a little' }],
    variants: {
      '6': {
        textureNote: 'A finger-length wedge of ripe avocado, with a little skin left on one side as a grip.',
        steps: [
          'Halve a ripe avocado, remove the pit, and cut a finger-length wedge — ripe avocado is served raw, with no cooking.',
          'Leave a little skin on one side of the wedge as a grip, or serve the flesh mashed on a spoon.',
          'A very ripe avocado can be slippery, so if the wedge keeps sliding out of baby\'s hand, roll it in a thin coating of oat flour for grip.',
          'Serve at room temperature.',
        ],
      },
      '9': {
        textureNote: 'Finger-length wedges of ripe avocado, or small bite-sized dice (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Halve a ripe avocado and scoop the flesh out of the skin.',
          'Cut it into finger-length wedges, or dice it into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'If the pieces are slippery, dust them lightly with oat flour so little fingers can grip them.',
          'Serve at room temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces or slices of ripe avocado.',
        steps: [
          'Halve a ripe avocado, remove the pit, and scoop out the flesh.',
          'Dice or slice it into small bite-sized pieces.',
          'If the pieces are slippery, dust them lightly with oat flour so little fingers can grip them.',
          'Serve at room temperature for baby to practice with a fork.',
        ],
      },
    },
  },
  {
    slug: 'simple-banana',
    title: 'Simple banana',
    minAgeMonths: 6,
    prepMinutes: 3,
    ironFocus: false,
    ingredients: [{ foodSlug: 'banana', quantityNote: '1 small ripe banana' }],
    variants: {
      '6': {
        textureNote: 'Finger-length spears, never round coin slices.',
        steps: [
          'Peel back one side of the banana and cut the flesh into finger-length spears — ripe banana is served raw, with no cooking.',
          'Leave a strip of peel at one end as a grip if that helps baby hold it.',
          'Do not serve whole round coin-shaped slices — they are a choking hazard; cut spears instead.',
          'Serve at room temperature.',
        ],
      },
      '9': {
        textureNote: 'Finger-length spears, or half-moons or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Peel the banana and cut it into finger-length spears, or into half-moons or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Keep away from whole round coin slices, which are a choking hazard.',
          'Serve at room temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized rounds or pieces.',
        steps: [
          'Peel the banana and slice it into small bite-sized rounds or pieces.',
          'Keep every piece small — a large round coin slice remains a choking hazard.',
          'Serve at room temperature.',
        ],
      },
    },
  },
  {
    slug: 'simple-apple',
    title: 'Simple apple',
    minAgeMonths: 6,
    prepMinutes: 15,
    ironFocus: false,
    ingredients: [{ foodSlug: 'apple', quantityNote: '1 apple' }],
    variants: {
      '6': {
        textureNote: 'Cooked apple wedges soft enough to mash between two fingers — never raw.',
        steps: [
          'Wash, peel, and core the apple, then cut it into thick, finger-length wedges.',
          'Steam or simmer the wedges for 8-12 minutes, or bake them at 375°F (190°C) for 20-25 minutes, until they mash easily between two fingers — never serve raw apple under 12 months.',
          'Raw apple is firm and can shear off into a hard, airway-blocking chunk, so test a wedge between your fingers before it reaches baby.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Soft cooked apple in finger-length wedges, or small bite-sized dice (no bigger than ½ inch) for pincer practice; still no raw apple.',
        steps: [
          'Wash, peel, and core the apple, cut it into thick, finger-length wedges, then steam or simmer them for 8-12 minutes, until they mash easily between two fingers.',
          'Serve the wedges, or dice some into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Still avoid raw apple at this age — it can shear off into a hard, airway-blocking chunk.',
          'Cool to a safe temperature and serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Cooked apple in small pieces, or finely grated raw apple introduced with caution.',
        steps: [
          'Wash, peel, and core the apple.',
          'Steam or simmer it for 8-12 minutes, until softened enough to mash between two fingers, and dice it small — the safest option for a first try.',
          'Once chewing is confident, thin raw slices or finely grated raw apple can be offered alongside; introduce raw apple with caution.',
          'Serve cooled to a safe temperature or at room temperature.',
        ],
      },
    },
  },
  {
    slug: 'simple-pear',
    title: 'Simple pear',
    minAgeMonths: 6,
    prepMinutes: 8,
    ironFocus: false,
    ingredients: [{ foodSlug: 'pear', quantityNote: '1 very ripe pear' }],
    variants: {
      '6': {
        textureNote: 'A finger-length wedge of very ripe pear, poached first if it is firm.',
        steps: [
          'Choose a very ripe pear that yields to gentle pressure, then wash and peel it.',
          'Cut a finger-length wedge; if the pear is still firm, steam or poach it at a bare simmer for 5-8 minutes first, until it mashes easily between two fingers.',
          'A firm, underripe pear behaves like raw apple, so poach it for 5-8 minutes whenever it does not yield to gentle pressure.',
          'Check the texture between two fingers and serve at room temperature or cooled to a safe temperature.',
        ],
      },
      '9': {
        textureNote: 'Finger-length wedges of ripe or lightly cooked pear, or small bite-sized dice (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Wash and peel a ripe pear, poaching it at a bare simmer for 5-8 minutes first if it is still firm.',
          'Cut it into finger-length wedges, or dice it into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature if poached, then serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces of ripe pear, cooked first if firm.',
        steps: [
          'Wash and peel a ripe pear, poaching it for 5-8 minutes first if it is still firm.',
          'Dice it into small bite-sized pieces.',
          'Serve at room temperature or cooled to a safe temperature.',
        ],
      },
    },
  },
  {
    slug: 'simple-blueberry',
    title: 'Simple blueberry',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'blueberry', quantityNote: '2 tablespoons blueberries' }],
    variants: {
      '6': {
        textureNote: 'Every berry smashed flat — no whole, round berries at all.',
        steps: [
          'Wash the blueberries well; they are served raw, so nothing here needs heat.',
          'Smash each one flat with a fork so no whole, round berry shape remains — whole blueberries are round, firm, and exactly airway-sized.',
          'Stir the smashed berries through a soft food such as yogurt or oats, or serve them on a pre-loaded spoon.',
          'Check the bowl for any berry that escaped the fork before serving.',
        ],
      },
      '9': {
        textureNote: 'Berries smashed flat or quartered lengthwise.',
        steps: [
          'Wash the blueberries.',
          'Smash each one flat, or quarter it lengthwise, so no round or half-berry shape remains.',
          'Serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Berries quartered lengthwise, never whole.',
        steps: [
          'Wash the blueberries.',
          'Quarter each one lengthwise rather than serving it whole, even as chewing improves.',
          'Serve at room temperature.',
        ],
      },
    },
  },
  {
    slug: 'simple-carrot',
    title: 'Simple carrot',
    minAgeMonths: 6,
    prepMinutes: 20,
    ironFocus: false,
    ingredients: [{ foodSlug: 'carrot', quantityNote: '1 medium carrot' }],
    variants: {
      '6': {
        textureNote: 'Finger-length spears cooked until they mash easily between two fingers.',
        steps: [
          'Wash and peel the carrot and cut it into finger-length spears.',
          'Steam or boil for 12-15 minutes, until a spear mashes easily between two fingers — never serve raw carrot under 12 months.',
          'Raw carrot is hard and can shear into a firm, airway-blocking chunk, so test a spear between your fingers first and cook it 3-5 minutes more if it resists.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Soft cooked carrot in finger-length spears, or small bite-sized cubes (no bigger than ½ inch) for pincer practice; still no raw carrot.',
        steps: [
          'Wash and peel the carrot and cut it into finger-length spears, then steam or boil them for 12-15 minutes, until they mash easily between two fingers.',
          'Serve the spears, or cut some into small bite-sized cubes (no bigger than ½ inch) for pincer practice.',
          'Keep avoiding raw carrot, which can shear into a firm, airway-blocking chunk.',
          'Cool to a safe temperature and serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Tender-soft carrot in small bite-sized pieces; raw carrot sticks wait until well beyond 12 months.',
        steps: [
          'Wash, peel, and steam or boil the carrot for 12-15 minutes, until tender-soft and fork-tender right through.',
          'Dice it into small bite-sized pieces.',
          'Hold off on raw carrot sticks until chewing is confident, well beyond 12 months.',
          'Cool to a safe temperature and serve.',
        ],
      },
    },
  },
  {
    slug: 'simple-potato',
    title: 'Simple potato',
    minAgeMonths: 6,
    prepMinutes: 25,
    ironFocus: false,
    ingredients: [{ foodSlug: 'potato', quantityNote: '1 medium Yukon Gold potato' }],
    variants: {
      '6': {
        textureNote: 'A thick finger-length wedge, peeled and cooked until it mashes easily between two fingers.',
        steps: [
          'Scrub the potato, cut away any green patches or sprouts, then peel it and cut it into thick, finger-length wedges.',
          'Steam or boil the wedges for 15-20 minutes, or bake them at 400°F (200°C) for 30-40 minutes, until a wedge mashes easily between two fingers.',
          'Test a wedge between your fingers before serving, and cook it 5 minutes more if it resists at all — potato is never served raw or firm.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
      '9': {
        textureNote: 'Finger-length wedges, a loose soft mash, or small bite-sized soft pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Scrub the potato, cut away any green patches or sprouts, and cut it into finger-length wedges or chunks — the skin can stay on once baby handles it well.',
          'Steam or boil wedges for 15-20 minutes, or chunks for 12-15 minutes, until a piece mashes easily between two fingers.',
          'Serve the wedges as they are, or mash the chunks loosely with a fork or cut them into small bite-sized soft pieces (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces, or a loose fork mash that is never beaten sticky.',
        steps: [
          'Scrub the potato and cut away any green patches or sprouts.',
          'Steam or boil it in chunks for 12-15 minutes, or bake it whole at 400°F (200°C) for 50-60 minutes, until a skewer slides in with no resistance and the flesh mashes easily.',
          'Serve it in small bite-sized pieces, or mash it loosely with a fork — broken up just enough to eat, never beaten until it turns gluey.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-beets',
    title: 'Simple beets',
    minAgeMonths: 6,
    prepMinutes: 30,
    ironFocus: false,
    ingredients: [{ foodSlug: 'beets', quantityNote: '1 medium beet' }],
    variants: {
      '6': {
        textureNote: 'A finger-length wedge, peeled and cooked until it mashes easily between two fingers.',
        steps: [
          'Scrub and peel the beet, trim off the top and the root, and cut it into thick, finger-length wedges (gloves help, since beet juice stains).',
          'Steam or boil the wedges for 20-25 minutes, or roast them at 400°F (200°C) for 30-40 minutes, until a wedge mashes easily between two fingers — never serve raw beet under 12 months.',
          'Raw beet is hard and can shear into a firm, airway-blocking chunk, so test a wedge between your fingers first and cook it 5 minutes more if it resists.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Soft cooked beet in finger-length wedges, or small bite-sized cubes (no bigger than ½ inch) for pincer practice; still no raw beet.',
        steps: [
          'Scrub, peel, and trim the beet, then cut it into finger-length wedges, or into small cubes (no bigger than ½ inch) for pincer practice.',
          'Steam or boil wedges for 20-25 minutes, or cubes for 12-15 minutes, until a piece mashes easily between two fingers.',
          'Test one piece between your fingers before serving; if it resists, cook it for 5 minutes more.',
          'Keep avoiding raw beet, which can shear into a firm, airway-blocking chunk.',
          'Cool to a safe temperature and serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Tender-soft beet in small bite-sized pieces; raw beet waits until well beyond 12 months.',
        steps: [
          'Scrub, peel, and dice the beet into small bite-sized pieces, then steam or boil them for 12-15 minutes, or roast them at 400°F (200°C) for 25-30 minutes, until fork-tender right through.',
          'Hold off on raw beet until chewing is confident, well beyond 12 months.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-zucchini',
    title: 'Simple zucchini',
    minAgeMonths: 6,
    prepMinutes: 12,
    ironFocus: false,
    ingredients: [{ foodSlug: 'zucchini', quantityNote: '1/2 small zucchini' }],
    variants: {
      '6': {
        textureNote: 'Finger-length spears steamed or roasted until soft.',
        steps: [
          'Wash the zucchini and cut it into finger-length spears, skin on or off.',
          'Steam the spears for 6-8 minutes, or roast them at 400°F (200°C) for 15-18 minutes, until they are soft right through.',
          'Check a spear mashes easily between two fingers before serving.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Soft cooked zucchini in finger-length spears, or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Wash the zucchini and cut it into finger-length spears, then steam them for 6-8 minutes, until they mash easily between two fingers.',
          'Serve the spears, or dice some into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature and serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces of tender zucchini.',
        steps: [
          'Wash and cut the zucchini, then steam it for 6-8 minutes, or roast it at 400°F (200°C) for 15-18 minutes, until fork-tender.',
          'Dice it into small bite-sized pieces.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-green-beans',
    title: 'Simple green beans',
    minAgeMonths: 6,
    prepMinutes: 10,
    ironFocus: false,
    ingredients: [{ foodSlug: 'green_beans', quantityNote: 'a small handful of green beans (about 6 pods)' }],
    variants: {
      '6': {
        textureNote: 'Whole trimmed pods steamed until they mash easily between two fingers.',
        steps: [
          'Wash the green beans and trim the ends.',
          'Steam them for 8-10 minutes, until they mash easily between two fingers — under-cooked green beans are stringy and fibrous.',
          'Test one pod between your fingers before serving; if it still snaps, steam it for 2-3 minutes more.',
          'Cool to a safe temperature and hand baby a whole pod as a finger food.',
        ],
      },
      '9': {
        textureNote: 'Whole soft steamed pods, or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Wash and trim the beans, then steam them for 8-10 minutes, until they mash easily between two fingers.',
          'Serve them whole, or cut some into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature and serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Tender green beans in small bite-sized pieces.',
        steps: [
          'Wash and trim the beans, then steam them for 8-10 minutes, until fork-tender.',
          'Cut them into small bite-sized pieces.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-peas',
    title: 'Simple peas',
    minAgeMonths: 6,
    prepMinutes: 8,
    ironFocus: false,
    ingredients: [{ foodSlug: 'peas', quantityNote: '1/4 cup fresh or frozen peas' }],
    variants: {
      '6': {
        textureNote: 'Peas cooked soft and mashed or squashed flat — never whole and round.',
        steps: [
          'Simmer or steam the peas for 4-6 minutes, until one squashes easily between finger and thumb.',
          'Mash them, or squash each pea flat between finger and thumb — whole round peas are small and firm enough to be a choking hazard.',
          'Check that no whole, round pea is left on the plate.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Peas squashed flat between finger and thumb, or lightly mashed.',
        steps: [
          'Simmer or steam the peas for 4-6 minutes, until soft.',
          'Squash each one flat between finger and thumb, or serve them lightly mashed.',
          'Do not serve peas straight from the pod, whole and round.',
          'Cool to a safe temperature and serve for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Tender peas, still squashed flat as the safer default.',
        steps: [
          'Simmer or steam the peas for 4-6 minutes, until tender and easily squashed.',
          'Squash them flat before serving — squashing stays the safer default even as chewing improves.',
          'Once chewing is confident, a small amount of whole soft peas can be offered.',
          'Cool to a safe temperature and serve.',
        ],
      },
    },
  },
  {
    slug: 'simple-rice',
    title: 'Simple white rice',
    minAgeMonths: 6,
    prepMinutes: 20,
    ironFocus: false,
    ingredients: [{ foodSlug: 'rice', quantityNote: '1/4 cup short-grain white rice' }],
    extraIngredients: [{ name: 'water, for cooking' }],
    variants: {
      '6': {
        textureNote: 'Soft, sticky rice pressed into a ball or patty rather than served as loose grains.',
        steps: [
          'Rinse the rice, then simmer it covered over low heat with plenty of water for 15-18 minutes, until every grain is very soft and sticky.',
          'Let it cool to a safe temperature, then press it into a soft ball or patty baby can pick up.',
          'Loose grains are hard for little hands, so serve the pressed shape rather than a scattered pile.',
          'Cool leftovers quickly, reheat them only once until steaming hot right through — 165°F (74°C) — and discard anything left after that single reheat.',
        ],
      },
      '9': {
        textureNote: 'Soft loose grains for pincer-grasp practice, or small pressed bites.',
        steps: [
          'Simmer the rinsed rice covered over low heat with plenty of water for 15-18 minutes, until soft, then rest it off the heat for 5 minutes.',
          'Serve a small pile of loose grains for pincer-grasp practice, or press some into small bites.',
          'Cool to a safe temperature before serving, and reheat any leftovers only once, to 165°F (74°C), before discarding them.',
        ],
      },
      '12': {
        textureNote: 'Soft cooked grains served alongside the rest of the meal.',
        steps: [
          'Simmer the rinsed rice covered over low heat for 15-18 minutes, until soft and the water is absorbed.',
          'Serve it as soft cooked grains alongside the other foods on the plate, with no added salt.',
          'Cool and store leftovers promptly, reheating only once to 165°F (74°C) before discarding them.',
        ],
      },
    },
  },
  {
    slug: 'simple-watermelon',
    title: 'Simple watermelon',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'watermelon', quantityNote: '1 thick wedge of seedless watermelon' }],
    variants: {
      '6': {
        textureNote: 'Finger-length sticks with all seeds and rind removed, thick enough to grip.',
        steps: [
          'Cut the rind away completely and pick out every seed; watermelon is served raw, with no cooking.',
          'Cut the flesh into finger-length wedges or sticks that are not too thin to grip.',
          'Watermelon is slippery and can slide toward the throat in large pieces, so keep every piece a manageable, gummable size.',
          'Serve chilled or at room temperature.',
        ],
      },
      '9': {
        textureNote: 'Seed-free, rind-free finger-length sticks, or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Remove all rind and check the watermelon flesh thoroughly for seeds.',
          'Cut it into finger-length sticks, or dice it into small bite-sized pieces (no bigger than ½ inch) for pincer practice, keeping every piece a size baby can gum.',
          'Serve chilled or at room temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Seed-free, rind-free small bite-sized pieces.',
        steps: [
          'Remove all rind and check for seeds once more.',
          'Dice the watermelon flesh into small bite-sized pieces rather than large slippery chunks.',
          'Serve chilled or at room temperature.',
        ],
      },
    },
  },

  // ---- Plain meats (item 331) ----
  {
    slug: 'simple-chicken',
    title: 'Simple chicken',
    minAgeMonths: 6,
    prepMinutes: 25,
    ironFocus: false,
    ingredients: [{ foodSlug: 'chicken', quantityNote: '1 small skinless chicken breast (about 55g)' }],
    extraIngredients: [{ name: 'olive oil or a spoonful of the cooking liquid, to moisten' }],
    variants: {
      '6': {
        textureNote: 'A finger-length strip of thoroughly cooked breast cut along the grain, or finely shredded chicken moistened so it is never dry.',
        steps: [
          'Trim any gristle from the chicken breast and check it carefully for small bones.',
          'Cook it thoroughly with no added salt — bake at 400°F (200°C) for 18-20 minutes, or poach at a bare simmer for 10-12 minutes — until a thermometer in the thickest part reads 165°F (74°C) and the juices run clear.',
          'Rest it for 5 minutes, then cut a finger-length strip along the grain, or shred it finely.',
          'Moisten the strip or the shreds with a little olive oil or cooking liquid — breast meat dries out fast and turns stringy when it does.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Finger-length strips, or small bite-sized shredded or chopped pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Bake the trimmed chicken breast at 400°F (200°C) for 18-20 minutes, until it reads 165°F (74°C) all the way through, then rest it for 5 minutes.',
          'Cut it into finger-length strips, or shred or chop it into small bite-sized pieces (no bigger than ½ inch) for pincer practice, feeling for any small bones as you go.',
          'Stir through a little olive oil or cooking liquid to moisten the pieces, so they are not crumbly.',
          'Serve at a safe temperature for baby to self-feed.',
        ],
      },
      '12': {
        textureNote: 'Small, soft bite-sized dice of thoroughly cooked breast.',
        steps: [
          'Bake the trimmed chicken breast at 400°F (200°C) for 18-20 minutes, until it reads 165°F (74°C) with clear juices, and rest it for 5 minutes.',
          'Dice it into small, soft bite-sized pieces.',
          'Moisten the dice with a little cooking liquid or olive oil, and check once more for small bones.',
          'Serve at a safe temperature with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-turkey',
    title: 'Simple turkey',
    minAgeMonths: 6,
    prepMinutes: 25,
    ironFocus: false,
    ingredients: [{ foodSlug: 'turkey', quantityNote: '55g (2oz) ground turkey, or a small boneless turkey thigh' }],
    extraIngredients: [
      { name: 'grated vegetable, to bind the ground turkey' },
      { name: 'olive oil or a spoonful of the cooking liquid, to moisten' },
    ],
    variants: {
      '6': {
        textureNote: 'A finger-length strip of thin turkey patty, or finely shredded thigh moistened so it is not dry.',
        steps: [
          'Shape the ground turkey into a thin patty, binding it with a little grated vegetable so it does not come out crumbly.',
          'Cook it through with no added salt — pan-fry over medium heat for 4-5 minutes a side, or bake at 375°F (190°C) for 18-20 minutes — until a thermometer in the center reads 165°F (74°C) and no pink remains.',
          'Rest it for 3-5 minutes, then cut the patty into finger-length strips, or shred slow-cooked thigh meat finely instead.',
          'Moisten with a little olive oil or cooking liquid so nothing is dry or crumbly.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Finger-length strips of thin turkey patty, or small bite-sized pieces (no bigger than ½ inch) for pincer practice, or a small meatball squashed completely flat.',
        steps: [
          'Shape the turkey into a thin patty or small meatballs, binding it with a little grated vegetable so it does not come out crumbly, and cook it through — pan-fry over medium heat for 4-5 minutes a side, or bake at 375°F (190°C) for 18-20 minutes — until it reads 165°F (74°C) with no pink left.',
          'Rest it for 3-5 minutes, then cut the patty into finger-length strips, or break it into small bite-sized pieces (no bigger than ½ inch) for pincer practice, and squash any small meatball completely flat.',
          'Stir through a little olive oil or cooking liquid to moisten the pieces, so they are not dry.',
          'Serve at a safe temperature for pincer-grasp practice, never as a firm round meatball.',
        ],
      },
      '12': {
        textureNote: 'Small, soft bite-sized dice or shreds of thoroughly cooked turkey.',
        steps: [
          'Shape the ground turkey into a thin patty, binding it with a little grated vegetable so it does not come out crumbly.',
          'Bake the turkey at 375°F (190°C) for 18-20 minutes, until it reads 165°F (74°C), then rest it for 3-5 minutes.',
          'Dice or shred it into small, soft bite-sized pieces.',
          'Moisten with a little cooking liquid or olive oil.',
          'Serve at a safe temperature with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-pork',
    title: 'Simple pork',
    minAgeMonths: 6,
    prepMinutes: 30,
    ironFocus: false,
    ingredients: [{ foodSlug: 'pork', quantityNote: '55g (2oz) pork tenderloin or loin, trimmed of all fat' }],
    extraIngredients: [{ name: 'olive oil or a spoonful of the cooking liquid, to moisten' }],
    variants: {
      '6': {
        textureNote: 'A finger-length strip of well-done tenderloin cut along the grain, moistened so it is not dry.',
        steps: [
          'Trim every piece of fat, rind, and gristle from the pork — cured pork such as bacon or ham is far too salty and is never a substitute here.',
          'Cook it well-done with no added salt — roast at 400°F (200°C) for 20-25 minutes, or pan-fry over medium heat for 5-6 minutes a side — until a thermometer in the thickest part reads 160°F (71°C).',
          'Rest it for 5 minutes, then cut a finger-length strip along the grain.',
          'Moisten the strip with a little olive oil or cooking liquid so it is not dry or chewy.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'Finger-length strips of well-done pork cut along the grain, or small bite-sized shredded or chopped pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Roast the trimmed pork at 400°F (200°C) for 20-25 minutes, until it reads 160°F (71°C), then rest it for 5 minutes.',
          'Cut it into finger-length strips along the grain, or shred or chop it into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Stir through a little olive oil or cooking liquid to moisten the pieces.',
          'Serve at a safe temperature for baby to self-feed.',
        ],
      },
      '12': {
        textureNote: 'Small, soft bite-sized dice, or shredded slow-cooked pork.',
        steps: [
          'Roast the trimmed pork at 400°F (200°C) for 20-25 minutes, until it reads 160°F (71°C), and rest it for 5 minutes — or slow-cook it for 2-3 hours until it falls apart.',
          'Dice it into small, soft bite-sized pieces, or shred it.',
          'Moisten with a little cooking liquid so nothing is dry or chewy.',
          'Serve at a safe temperature with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-lamb',
    title: 'Simple lamb',
    minAgeMonths: 6,
    prepMinutes: 30,
    ironFocus: false,
    ingredients: [{ foodSlug: 'lamb', quantityNote: '55g (2oz) ground lamb, or a piece of boneless lamb shoulder' }],
    extraIngredients: [{ name: 'olive oil or a spoonful of the cooking liquid, to moisten' }],
    variants: {
      '6': {
        textureNote: 'A soft, moist pile of well-done ground lamb, or a finger-length shred of slow-cooked shoulder.',
        steps: [
          'Use ground lamb or boneless shoulder only — chops and anything on the bone are not a baby food — and check by feel for bone fragments.',
          'Cook it well-done with no added salt: brown the ground lamb over medium heat for 6-8 minutes, or slow-cook the shoulder for 2-3 hours until it falls apart, in either case until a thermometer reads 160°F (71°C).',
          'Drain off the fat, rest it for 3-5 minutes, and moisten with a little olive oil or cooking liquid.',
          'Serve as a soft pile of finely crumbled ground lamb, or pull a finger-length shred from the shoulder.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'A finger-length shred of slow-cooked shoulder, or small bite-sized pieces of well-done ground lamb or shoulder (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Brown the ground lamb over medium heat for 6-8 minutes, or slow-cook boneless shoulder until it falls apart, until it reads 160°F (71°C) with no pink left.',
          'Drain the fat, then pull a finger-length shred from the shoulder, or break the meat into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Stir through a little olive oil or cooking liquid to moisten the pieces, so they are not dry.',
          'Serve at a safe temperature for pincer-grasp practice.',
        ],
      },
      '12': {
        textureNote: 'Small, soft bite-sized dice or shreds of tender slow-cooked lamb.',
        steps: [
          'Slow-cook boneless lamb shoulder for 2-3 hours until it is falling apart, or brown the ground lamb over medium heat for 6-8 minutes, until it reads 160°F (71°C).',
          'Drain the fat, then dice or shred the meat into small, soft bite-sized pieces.',
          'Moisten with a little cooking liquid or olive oil.',
          'Serve at a safe temperature with no added salt, checking once more for bone fragments.',
        ],
      },
    },
  },

  // ---- More fish ----
  {
    slug: 'simple-cod',
    title: 'Simple cod',
    minAgeMonths: 6,
    prepMinutes: 15,
    ironFocus: false,
    ingredients: [{ foodSlug: 'cod', quantityNote: '55g (2oz) skinless cod fillet' }],
    extraIngredients: [{ name: 'olive oil or a spoonful of the cooking liquid, to moisten' }],
    variants: {
      '6': {
        textureNote: 'A soft finger-length piece of flaked cod, checked through with your fingers for bones.',
        steps: [
          'Run your fingers over the fillet and pull out every bone you can feel.',
          'Bake it at 400°F (200°C) for 10-12 minutes, or poach it at a bare simmer for 6-8 minutes, until it is opaque right through and flakes under gentle pressure — 145°F (63°C) on a thermometer.',
          'Flake a soft finger-length piece, running your fingers through the flakes for bones once more.',
          'Moisten it with a little cooking liquid or olive oil — cod flakes dry quickly.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'A soft finger-length piece of flaked cod, or small bite-sized flakes (no bigger than ½ inch) for pincer practice, re-checked for stray bones.',
        steps: [
          'Bake the cod at 400°F (200°C) for 10-12 minutes, until it is opaque and separates easily with a fork at 145°F (63°C).',
          'Flake it, feeling through every flake for bones, then press some into a soft finger-length piece, or leave small bite-sized flakes (no bigger than ½ inch) for pincer practice.',
          'Moisten the flakes with a little cooking liquid or olive oil.',
          'Serve at a safe temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized flakes, or a small piece of fillet to pick apart.',
        steps: [
          'Bake the cod at 400°F (200°C) for 10-12 minutes, until opaque and flaking at 145°F (63°C), then let it cool to a safe temperature.',
          'Flake it into small bite-sized pieces, or leave a small piece of fillet for baby to pick apart.',
          'Moisten the flakes with a little olive oil.',
          'Check by feel for bones one last time before it reaches the plate.',
          'Serve with no added salt, alongside whatever else is on the tray.',
        ],
      },
    },
  },
  {
    slug: 'simple-trout',
    title: 'Simple trout',
    minAgeMonths: 6,
    prepMinutes: 15,
    ironFocus: false,
    ingredients: [{ foodSlug: 'trout', quantityNote: '55g (2oz) trout fillet, skin removed' }],
    extraIngredients: [{ name: 'olive oil or a spoonful of the cooking liquid, to moisten' }],
    variants: {
      '6': {
        textureNote: 'A soft finger-length piece of flaked trout, checked twice for pin bones.',
        steps: [
          'Run your fingers along the trout fillet and pull out the row of fine pin bones — they survive cooking, and a fillet sold as deboned often still has some.',
          'Bake it at 375°F (190°C) for 10-12 minutes, or poach it at a bare simmer for 6-8 minutes, until it is opaque right through and flakes under gentle pressure — 145°F (63°C) on a thermometer.',
          'Flake a soft finger-length piece, then check the flakes by feel for pin bones a second time.',
          'Moisten with a little cooking liquid or olive oil.',
          'Cool to a safe temperature and serve.',
        ],
      },
      '9': {
        textureNote: 'A soft finger-length piece of flaked trout, or small bite-sized flakes (no bigger than ½ inch) for pincer practice, checked twice for pin bones.',
        steps: [
          'Bake the trout at 375°F (190°C) for 10-12 minutes, until it is opaque and separates easily with a fork at 145°F (63°C).',
          'Flake it, checking by feel for pin bones twice, then press some into a soft finger-length piece, or leave small bite-sized flakes (no bigger than ½ inch) for pincer practice.',
          'Moisten the flakes with a little cooking liquid or olive oil.',
          'Serve at a safe temperature for pincer-grasp self-feeding.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized flakes of cooked trout.',
        steps: [
          'Bake the trout at 375°F (190°C) for 10-12 minutes, until opaque and flaking at 145°F (63°C), then let it cool to a safe temperature.',
          'Flake it into small bite-sized pieces, checking twice for pin bones.',
          'Moisten the flakes with a little olive oil.',
          'Serve with no added salt, alongside whatever else is on the tray.',
        ],
      },
    },
  },
  {
    slug: 'simple-tuna',
    title: 'Simple canned light tuna',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'tuna', quantityNote: '2 tablespoons skipjack ("light") tuna, canned in water and drained' }],
    extraIngredients: [{ name: 'plain whole-milk yogurt, mashed avocado, or olive oil, to moisten' }],
    variants: {
      '6': {
        textureNote: 'A soft mashed pile of tuna, smooth and wet enough to scoop from a pre-loaded spoon.',
        steps: [
          'Look for skipjack ("light") tuna canned in water, ideally with no salt added — never albacore, white, or bigeye tuna, which carry far more mercury.',
          'Drain it well and mash it thoroughly with plain yogurt, mashed avocado, or a little olive oil until it is moistened and no dry, crumbly lumps remain.',
          'Serve as a soft mashed pile, or pre-load a spoon and hand it over.',
          'Keep tuna to about one small serving a week while baby is under two.',
        ],
      },
      '9': {
        textureNote: 'Soft, small bite-sized dollops (no bigger than ½ inch) of mashed tuna, or tuna stirred through a mash.',
        steps: [
          'Drain skipjack ("light") tuna canned in water and mash it smooth with yogurt or a little olive oil until it is moistened and no dry, crumbly lumps remain.',
          'Serve it as soft, small bite-sized dollops (no bigger than ½ inch), or stir it through soft pasta or a vegetable mash.',
          'Never offer it dry and crumbly — on its own it packs into a dense ball in the mouth.',
          'Keep tuna to about one small serving a week while baby is under two.',
        ],
      },
      '12': {
        textureNote: 'Small bite-sized pieces of mashed or flaked tuna, moistened.',
        steps: [
          'Drain skipjack ("light") tuna canned in water, keeping to a no-salt-added can.',
          'Mash or flake it into small bite-sized pieces, moistened with yogurt or olive oil.',
          'Stir it through pasta or spread it thinly, still never in a dry pile.',
          'Keep tuna to about one small serving a week while baby is under two.',
        ],
      },
    },
  },

  // ---- Plain oats ----
  {
    slug: 'simple-oats',
    title: 'Simple oats',
    minAgeMonths: 6,
    prepMinutes: 8,
    ironFocus: false,
    ingredients: [{ foodSlug: 'oats', quantityNote: '3 tablespoons rolled or quick oats' }],
    extraIngredients: [{ name: 'breast milk, formula, whole milk (once baby has had yogurt or cheese), or water' }],
    variants: {
      '6': {
        textureNote: 'A smooth, thinned oatmeal loose enough to drip slowly off a spoon.',
        steps: [
          'Simmer the oats with plenty of breast milk, formula, whole milk, or water over medium-low heat for 4-5 minutes, stirring, until the flakes are completely soft.',
          'Thin the oatmeal until it drips slowly off a spoon rather than sitting in a stiff lump.',
          'Stir well to release hot spots and cool to a safe temperature.',
          'Serve on a pre-loaded spoon — plain oats carry far less iron than the fortified kind, so pair the meal with an iron-rich food.',
        ],
      },
      '9': {
        textureNote: 'A thicker, spoonable oatmeal with a little texture left.',
        steps: [
          'Simmer the oats with breast milk, formula, whole milk, or water over medium-low heat for 4-5 minutes, to a thicker, spoonable consistency.',
          'Leave a little texture rather than cooking it completely smooth.',
          'Stir well to release hot spots, cool to a safe temperature, and serve in a bowl with a spoon for self-feeding practice.',
        ],
      },
      '12': {
        textureNote: 'A thick, family-style oatmeal.',
        steps: [
          'Simmer the oats with breast milk, formula, whole milk, or water over medium-low heat for 5-6 minutes, adding liquid a splash at a time, until thick and family-style.',
          'Stir well to release hot spots and cool to a safe temperature.',
          'Serve unsweetened, with no added sugar — and use rolled or quick oats rather than steel-cut, which stay chewy.',
        ],
      },
    },
  },

  // ---- Seeds (served raw: ground, soaked, or sprinkled — never cooked) ----
  {
    slug: 'simple-sesame-seeds',
    title: 'Simple sesame seeds',
    minAgeMonths: 6,
    prepMinutes: 2,
    ironFocus: false,
    ingredients: [{ foodSlug: 'sesame_seeds', quantityNote: 'a pinch of sesame seeds, whole or ground to a fine meal' }],
    variants: {
      '6': {
        textureNote: 'A pinch of ground or whole sesame seeds stirred through a wet food so nothing is dry or loose.',
        steps: [
          'Grind the sesame seeds to a fine meal if you want them to disappear completely, or leave them whole.',
          'Sprinkle a pinch over a wet food — oatmeal, yogurt, or a soft vegetable mash — so the seeds cling rather than scatter.',
          'Stir them through, and never hand over a spoonful or a pile of dry seeds: any dry seed is easy to inhale.',
        ],
      },
      '9': {
        textureNote: 'A pinch of whole or ground seeds stirred through yogurt, oatmeal, or a mash.',
        steps: [
          'Sprinkle a pinch of whole or ground sesame seeds over yogurt, oatmeal, hummus, or soft vegetables.',
          'Stir them through a mash so they cling rather than scatter across the tray.',
          'Keep it to a pinch, never a spoonful of dry seeds.',
        ],
      },
      '12': {
        textureNote: 'A pinch sprinkled over family food or stirred into a dip or a mash.',
        steps: [
          'Sprinkle a pinch of sesame seeds over family food, or stir them into a dip or a mash.',
          'Ground seeds disappear into the food; whole seeds cling to anything wet.',
          'It stays a pinch — a spoonful of dry seeds is still a hazard at this age.',
        ],
      },
    },
  },
  {
    slug: 'simple-chia-seeds',
    title: 'Simple chia seeds',
    minAgeMonths: 6,
    prepMinutes: 15,
    ironFocus: false,
    ingredients: [{ foodSlug: 'chia_seeds', quantityNote: '1 teaspoon chia seeds' }],
    extraIngredients: [{ name: 'milk, water, or mashed fruit, to soak', quantityNote: '4-5 tablespoons' }],
    variants: {
      '6': {
        textureNote: 'A soft chia gel thinned to a smooth, spoonable pudding, stirred through milk or mashed fruit.',
        steps: [
          'Soak 1 teaspoon of chia seeds in 4-5 tablespoons of milk, water, or mashed fruit.',
          'Leave it at least 10 minutes, until every seed has swelled into a soft gel with no dry grit left.',
          'Thin it until it is smooth and spoonable rather than stiff.',
          'Never offer chia dry: it absorbs many times its weight in liquid and can swell and clump after it is swallowed.',
        ],
      },
      '9': {
        textureNote: 'Soaked, gelled chia stirred through yogurt, oatmeal, or a fruit mash.',
        steps: [
          'Soak 1 teaspoon of chia in 4-5 tablespoons of milk, water, or mashed fruit for at least 10 minutes, until it is a soft gel.',
          'Stir the gel through yogurt, oatmeal, or a fruit mash.',
          'Keep it spoonable rather than stiff, and never serve the seeds dry.',
        ],
      },
      '12': {
        textureNote: 'Soaked chia in a pudding, oatmeal, or smoothie — never dry.',
        steps: [
          'Soak the chia first, every time: at least 10 minutes in milk, water, or fruit.',
          'Stir the gel into a pudding, oatmeal, or smoothie.',
          'Chia is very high in fiber, so a teaspoon at a time is plenty, with extra fluid alongside.',
        ],
      },
    },
  },
  {
    slug: 'simple-flax-seeds',
    title: 'Simple flax seeds',
    minAgeMonths: 6,
    prepMinutes: 2,
    ironFocus: false,
    ingredients: [{ foodSlug: 'flax_seeds', quantityNote: '1 teaspoon flaxseed, ground to a meal' }],
    variants: {
      '6': {
        textureNote: 'A teaspoon of ground flaxseed stirred through oatmeal, yogurt, or a vegetable mash until it disappears.',
        steps: [
          'Grind the flaxseed to a meal — whole seeds are hard and slippery and pass straight through undigested.',
          'Stir 1 teaspoon of the meal through oatmeal, yogurt, or a soft vegetable mash until it disappears.',
          'Serve it wet, never as a dry powder on a spoon.',
          'Keep the rest of the meal in the fridge: ground flax turns rancid quickly.',
        ],
      },
      '9': {
        textureNote: 'Ground flaxseed stirred through oatmeal, yogurt, or a fruit mash.',
        steps: [
          'Grind the flaxseed fresh, or use meal you ground earlier and kept in the fridge.',
          'Stir a teaspoon through oatmeal, yogurt, a fruit mash, or a fritter mix.',
          'Whole seeds stay off the menu — it is the grinding that makes flax useful and safe.',
        ],
      },
      '12': {
        textureNote: 'Ground flaxseed stirred into oatmeal or into whatever you are baking.',
        steps: [
          'Use ground flaxseed only, stirred into oatmeal or into whatever you are baking.',
          'Whole seeds still pass through undigested, so it is the meal that goes in.',
          'Grind small batches and keep them in the fridge.',
        ],
      },
    },
  },
  {
    slug: 'simple-hemp-seeds',
    title: 'Simple hemp seeds',
    minAgeMonths: 6,
    prepMinutes: 2,
    ironFocus: false,
    ingredients: [{ foodSlug: 'hemp_seeds', quantityNote: '1 teaspoon hulled hemp hearts' }],
    variants: {
      '6': {
        textureNote: 'A pinch of hulled hemp hearts stirred through wet oatmeal, yogurt, or a vegetable mash.',
        steps: [
          'Use hulled hemp hearts, not whole hemp seed with the shell on — the shell is hard and fibrous, the hearts are soft.',
          'Sprinkle a pinch over oatmeal, yogurt, or a soft vegetable mash.',
          'Stir them through so they soften and cling rather than scatter across the tray.',
        ],
      },
      '9': {
        textureNote: 'Hulled hemp hearts sprinkled or stirred through soft food.',
        steps: [
          'Sprinkle or stir a teaspoon of hulled hemp hearts through oatmeal, yogurt, soft fruit, or vegetables.',
          'They need no grinding — the hearts crumble easily on their own.',
          'Keep the bag sealed in the fridge; hemp hearts are oily and turn rancid in a warm pantry.',
        ],
      },
      '12': {
        textureNote: 'Hulled hemp hearts sprinkled over family food or stirred into oatmeal and dips.',
        steps: [
          'Sprinkle hulled hemp hearts over family food, or stir them into oatmeal, dips, and baking.',
          'Whole shelled hemp seed stays off the menu; the hulled hearts are the soft part.',
          'Store them sealed in the fridge to keep them from turning rancid.',
        ],
      },
    },
  },
  {
    slug: 'simple-pumpkin-seeds',
    title: 'Simple pumpkin seeds',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'pumpkin_seeds', quantityNote: '1 teaspoon hulled pumpkin seeds, ground to a fine meal' }],
    variants: {
      '6': {
        textureNote: 'A teaspoon of fine pumpkin seed meal stirred through oatmeal, yogurt, or a vegetable mash.',
        steps: [
          'Whole pumpkin seeds are a listed choking hazard and stay off the menu until age 4-5 — grind hulled seeds to a fine, flour-like meal first.',
          'Stir 1 teaspoon of the meal through oatmeal, yogurt, or a soft vegetable mash.',
          'A smooth pumpkin seed butter thinned with warm water until runny works the same way — never thick, never a spoonful straight.',
          'Check that nothing crunchy is left before it reaches the tray.',
        ],
      },
      '9': {
        textureNote: 'Fine pumpkin seed meal stirred through oatmeal, yogurt, or a mash, or thinned smooth butter spread very thinly.',
        steps: [
          'Grind hulled pumpkin seeds to a fine meal, or use a smooth pumpkin seed butter.',
          'Stir the meal through oatmeal, yogurt, or a mash, or thin the butter until it is runny and spread it very thinly.',
          'Whole and chopped seeds are still a hazard at this age, and remain one for years yet.',
        ],
      },
      '12': {
        textureNote: 'Ground meal or thinned smooth butter — never whole or chopped seeds.',
        steps: [
          'Keep to finely ground pumpkin seed meal, or a smooth butter thinned until runny.',
          'Stir the meal into food, or spread the thinned butter in a thin layer.',
          'Whole seeds stay off the menu until age 4-5, however confident the chewing looks.',
        ],
      },
    },
  },
  {
    slug: 'simple-sunflower-seed-butter',
    title: 'Simple sunflower seed butter',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [
      { foodSlug: 'sunflower_seed_butter', quantityNote: '1-2 teaspoons smooth, unsalted sunflower seed butter' },
    ],
    extraIngredients: [{ name: 'warm water, breast milk, formula, or whole milk (once baby has had yogurt or cheese), to thin' }],
    variants: {
      '6': {
        textureNote: 'Smooth sunflower seed butter thinned until runny, on a spoon or in a very thin layer on a soft toast finger — never a thick spoonful.',
        steps: [
          'Measure 1-2 teaspoons of smooth, unsalted, unsweetened sunflower seed butter into a small bowl.',
          'Thin it with warm water, breast milk, formula, or whole milk, stirring until it is runny rather than thick or sticky.',
          'Thick or sticky seed butter is a serious choking hazard, so never serve a spoonful straight, and never whole sunflower seeds.',
          'Offer the thinned mixture on a pre-loaded spoon, in a small amount.',
        ],
      },
      '9': {
        textureNote: 'Runny thinned sunflower seed butter stirred through food, or spread very thinly.',
        steps: [
          'Thin smooth sunflower seed butter with warm water, breast milk, formula, or whole milk until it is runny.',
          'Stir it into oatmeal or yogurt, or spread a very thin layer on soft fruit.',
          'Keep the layer thin — never a thick glob, and never a spoonful straight.',
        ],
      },
      '12': {
        textureNote: 'Thinned sunflower seed butter used as a spread or a dip, still never a thick layer.',
        steps: [
          'Thin smooth sunflower seed butter with warm water, breast milk, formula, or whole milk until runny before using it as a spread or a dip base.',
          'Keep any spread layer thin; thick spoonfuls and globs remain a choking hazard.',
          'Check the label for added salt and sugar — sunflower seed butter is not a nut butter, but it is often sweetened.',
        ],
      },
    },
  },

  // ---- Tree nuts (ground or thinned only — never whole, never in pieces) ----
  {
    slug: 'simple-cashew-butter',
    title: 'Simple cashew butter',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'cashew_butter', quantityNote: '1-2 teaspoons smooth, unsalted cashew butter' }],
    extraIngredients: [{ name: 'warm water, breast milk, or formula, to thin' }],
    variants: {
      '6': {
        textureNote: 'Smooth cashew butter thinned until runny, on a spoon or in a very thin layer on a soft toast finger — never a thick spoonful.',
        steps: [
          'Measure 1-2 teaspoons of smooth, unsalted cashew butter into a small bowl.',
          'Thin it with warm water, breast milk, or formula, stirring until it is runny rather than thick or sticky.',
          'Thick or sticky nut butter is a serious choking hazard, so never serve a spoonful straight, and never whole or chopped cashews.',
        ],
      },
      '9': {
        textureNote: 'Runny thinned cashew butter stirred through food, or spread very thinly.',
        steps: [
          'Thin smooth cashew butter with warm water, breast milk, or formula until it is runny.',
          'Stir it into oatmeal or yogurt, or spread a very thin layer on soft fruit.',
          'Keep the layer thin — never a thick glob, and never a spoonful straight.',
        ],
      },
      '12': {
        textureNote: 'Thinned cashew butter used as a spread or a dip, still never a thick layer.',
        steps: [
          'Thin smooth cashew butter with warm water, breast milk, or formula until runny before using it as a spread or a dip base.',
          'Keep any spread layer thin; thick spoonfuls and globs remain a choking hazard.',
          'Whole and chopped nuts stay off the menu until age 4-5, at every stage.',
        ],
      },
    },
  },
  {
    slug: 'simple-walnuts',
    title: 'Simple walnuts',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'walnuts', quantityNote: '1 teaspoon shelled walnuts, ground to a fine meal' }],
    variants: {
      '6': {
        textureNote: 'A teaspoon of fine walnut meal stirred through oatmeal, yogurt, or a fruit mash.',
        steps: [
          'Grind shelled walnuts to a fine, flour-like meal — whole nuts and nut pieces are a serious choking hazard and stay off the menu until age 4-5.',
          'Stir 1 teaspoon of the meal through oatmeal, yogurt, or a fruit mash until nothing crunchy is left.',
          'Keep the rest of the meal in the fridge — walnut meal turns rancid quickly.',
        ],
      },
      '9': {
        textureNote: 'Fine walnut meal stirred through oatmeal, yogurt, soft fruit, or a fritter mix.',
        steps: [
          'Grind shelled walnuts to a fine meal, in a small batch.',
          'Stir it through oatmeal, yogurt, soft fruit, or a fritter mix.',
          'Pieces and halves stay off the menu — it is the grinding that makes this safe.',
        ],
      },
      '12': {
        textureNote: 'Fine walnut meal stirred into food, or a smooth walnut butter thinned runny.',
        steps: [
          'Keep to finely ground walnut meal stirred into food, or a smooth walnut butter thinned until runny.',
          'Pieces, halves, and whole nuts stay off the menu until age 4-5.',
          'Grind small batches and keep the meal in the fridge.',
        ],
      },
    },
  },
  {
    slug: 'simple-pistachios',
    title: 'Simple pistachios',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [
      { foodSlug: 'pistachios', quantityNote: '1 teaspoon shelled, unsalted pistachios, ground to a fine meal' },
    ],
    variants: {
      '6': {
        textureNote: 'A teaspoon of fine pistachio meal stirred through oatmeal, yogurt, or a fruit mash.',
        steps: [
          'Use shelled, unsalted pistachios — salted ones carry far too much sodium for a baby — and grind them to a fine, flour-like meal.',
          'Stir 1 teaspoon of the meal through oatmeal, yogurt, or a fruit mash.',
          'Whole and chopped pistachios are a serious choking hazard and stay off the menu until age 4-5.',
        ],
      },
      '9': {
        textureNote: 'Fine pistachio meal stirred through oatmeal, yogurt, soft fruit, or a mash.',
        steps: [
          'Grind shelled, unsalted pistachios to a fine meal, in a small batch.',
          'Stir it through oatmeal, yogurt, soft fruit, or a mash.',
          'Never serve them in the shell, and never in pieces.',
        ],
      },
      '12': {
        textureNote: 'Fine pistachio meal stirred into food; whole and chopped nuts stay off the menu.',
        steps: [
          'Keep to finely ground pistachio meal stirred into food.',
          'Whole and chopped nuts stay off the menu until age 4-5.',
          'Cashew and pistachio are closely related, so a reaction to one means taking care with the other.',
        ],
      },
    },
  },
  {
    slug: 'simple-hazelnuts',
    title: 'Simple hazelnuts',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [
      { foodSlug: 'hazelnuts', quantityNote: '1 teaspoon skinned, shelled hazelnuts, ground to a fine meal' },
    ],
    variants: {
      '6': {
        textureNote: 'A teaspoon of fine hazelnut meal stirred through oatmeal, yogurt, or a fruit mash, or plain hazelnut butter thinned runny.',
        steps: [
          'Grind skinned, shelled hazelnuts to a fine, flour-like meal, or use a plain smooth hazelnut butter.',
          'Stir 1 teaspoon of the meal through oatmeal, yogurt, or a fruit mash, or thin the butter with warm water until it is runny.',
          'Skip chocolate hazelnut spread, which is mostly sugar.',
          'Whole and chopped hazelnuts are a serious choking hazard and stay off the menu until age 4-5.',
        ],
      },
      '9': {
        textureNote: 'Fine hazelnut meal stirred through soft food, or thinned plain hazelnut butter spread very thinly.',
        steps: [
          'Grind skinned hazelnuts to a fine meal, or thin plain hazelnut butter until it is runny.',
          'Stir the meal through oatmeal, yogurt, or soft fruit, or spread the thinned butter very thinly.',
          'Nothing crunchy should be left — pieces stay off the menu.',
        ],
      },
      '12': {
        textureNote: 'Fine hazelnut meal or thinned plain hazelnut butter; whole and chopped nuts stay off the menu.',
        steps: [
          'Keep to finely ground hazelnut meal, or a plain smooth butter thinned until runny.',
          'Read the jar: plain hazelnut butter only, with no added sugar.',
          'Whole and chopped nuts stay off the menu until age 4-5.',
        ],
      },
    },
  },
  {
    slug: 'simple-pecans',
    title: 'Simple pecans',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'pecans', quantityNote: '1 teaspoon shelled pecans, ground to a fine meal' }],
    variants: {
      '6': {
        textureNote: 'A teaspoon of fine pecan meal stirred through oatmeal, yogurt, or a fruit mash.',
        steps: [
          'Grind shelled pecans to a fine, flour-like meal — halves and pieces are a serious choking hazard and stay off the menu until age 4-5.',
          'Stir 1 teaspoon of the meal through oatmeal, yogurt, or a fruit mash until nothing crunchy is left.',
          'Keep the rest in the fridge — pecan meal is oily and turns rancid quickly.',
        ],
      },
      '9': {
        textureNote: 'Fine pecan meal stirred through oatmeal, yogurt, soft fruit, or a mash.',
        steps: [
          'Grind shelled pecans to a fine meal, in a small batch.',
          'Stir it through oatmeal, yogurt, soft fruit, or a mash.',
          'Halves and pieces stay off the menu — grinding is what makes this safe.',
        ],
      },
      '12': {
        textureNote: 'Fine pecan meal stirred into food; halves and pieces stay off the menu.',
        steps: [
          'Keep to finely ground pecan meal stirred into food.',
          'Halves, pieces, and whole nuts stay off the menu until age 4-5.',
          'Grind small batches and keep the meal in the fridge.',
        ],
      },
    },
  },
  // Item 343. Both nuts are raw-served: no step here cooks anything, not even
  // the word "toast" — the grinding is the whole preparation.
  {
    slug: 'simple-almonds',
    title: 'Simple almonds',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'almonds', quantityNote: '1 teaspoon shelled almonds, ground to a fine meal' }],
    variants: {
      '6': {
        textureNote: 'A teaspoon of fine almond meal stirred through oatmeal, yogurt, or a fruit mash.',
        steps: [
          'Grind shelled almonds to a fine, flour-like meal — whole and chopped almonds are a serious choking hazard and stay off the menu until age 4-5.',
          'Stir 1 teaspoon of the meal through oatmeal, yogurt, or a fruit mash until nothing hard is left.',
          'Plain almond flour from a bag is the same thing, as long as nothing has been added to it.',
        ],
      },
      '9': {
        textureNote: 'Fine almond meal stirred through oatmeal, yogurt, soft fruit, or a mash.',
        steps: [
          'Grind shelled almonds to a fine meal, in a small batch.',
          'Stir it through oatmeal, yogurt, soft fruit, or a mash.',
          'Pieces and halves stay off the menu — the grinding is what makes this safe.',
        ],
      },
      '12': {
        textureNote: 'Fine almond meal stirred into food, or a smooth almond butter thinned runny.',
        steps: [
          'Keep to finely ground almond meal stirred into food, or a smooth almond butter thinned until runny.',
          'Pieces, halves, and whole nuts stay off the menu until age 4-5.',
          'Grind small batches and keep the meal in the fridge.',
        ],
      },
    },
  },
  {
    slug: 'simple-cashews',
    title: 'Simple cashews',
    minAgeMonths: 6,
    prepMinutes: 5,
    ironFocus: false,
    ingredients: [{ foodSlug: 'cashews', quantityNote: '1 teaspoon plain, unsalted cashews, ground to a fine meal' }],
    variants: {
      '6': {
        textureNote: 'A teaspoon of fine cashew meal stirred through oatmeal, yogurt, or a fruit mash.',
        steps: [
          'Grind plain, unsalted cashews to a fine, flour-like meal — whole and chopped cashews are a serious choking hazard and stay off the menu until age 4-5.',
          'Stir 1 teaspoon of the meal through oatmeal, yogurt, or a fruit mash until nothing hard is left.',
          'Use plain kernels rather than salted ones, which carry far too much sodium for a baby.',
        ],
      },
      '9': {
        textureNote: 'Fine cashew meal stirred through oatmeal, yogurt, soft fruit, or a mash.',
        steps: [
          'Grind plain, unsalted cashews to a fine meal, in a small batch.',
          'Stir it through oatmeal, yogurt, soft fruit, or a mash.',
          'Pieces and halves stay off the menu — the grinding is what makes this safe.',
          'Cashew and pistachio are closely related, so a reaction to one means taking care with the other.',
        ],
      },
      '12': {
        textureNote: 'Fine cashew meal stirred into food, or a smooth cashew butter thinned runny.',
        steps: [
          'Keep to finely ground cashew meal stirred into food, or a smooth cashew butter thinned until runny.',
          'Pieces, halves, and whole nuts stay off the menu until age 4-5.',
          'Grind small batches and keep the meal in the fridge.',
        ],
      },
    },
  },
  {
    slug: 'simple-brussels-sprouts',
    title: 'Simple brussels sprouts',
    minAgeMonths: 6,
    prepMinutes: 20,
    ironFocus: false,
    ingredients: [{ foodSlug: 'brussels_sprouts', quantityNote: '4-5 Brussels sprouts' }],
    variants: {
      '6': {
        textureNote: 'Very soft steamed Brussels sprouts, cut into quarters to hold or mashed smooth — never a whole sprout.',
        steps: [
          'Wash the Brussels sprouts, trim the stem ends, pull off any yellow or loose outer leaves, and halve them lengthwise.',
          'Steam the halves over boiling water for 10-12 minutes, until a knife slides through the core with no resistance and a piece mashes easily between two fingers — raw or under-cooked Brussels sprouts are firm and hard to chew.',
          'Cut each half lengthwise into two quarters for baby to hold, or mash a few smooth for a pre-loaded spoon — never a whole sprout, which is round and firm.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
      '9': {
        textureNote: 'Soft steamed quarters, or small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
        steps: [
          'Wash the Brussels sprouts, trim the stem ends, pull off any yellow or loose outer leaves, and halve them lengthwise.',
          'Steam the halves over boiling water for 10-12 minutes, until a knife slides through the core easily.',
          'Cut them into quarters, or into small bite-sized pieces (no bigger than ½ inch) for pincer practice.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
      '12': {
        textureNote: 'Tender quarters or small bite-sized pieces, steamed or roasted, served as a side.',
        steps: [
          'Wash the Brussels sprouts, trim the stem ends, pull off any yellow or loose outer leaves, and halve them lengthwise.',
          'Steam the halves for 8-10 minutes, or roast them cut-side down on a lined baking sheet at 400°F (200°C) for 20-25 minutes, until tender all the way through the core.',
          'Pull any crispy or charred outer leaves off roasted halves, then cut the Brussels sprouts into quarters or small bite-sized pieces.',
          'Cool to a safe temperature and serve with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-kale',
    title: 'Simple kale',
    minAgeMonths: 6,
    prepMinutes: 12,
    ironFocus: false,
    ingredients: [{ foodSlug: 'kale', quantityNote: '3-4 large kale leaves' }],
    variants: {
      '6': {
        textureNote: 'Very soft steamed kale, chopped finely and stirred through a mash or another soft food — never a whole leaf.',
        steps: [
          'Wash the kale, pull the leaves off the tough center stems, and throw the stems away.',
          'Steam the kale leaves for 5-7 minutes, until they are dark, completely limp, and very soft — raw or under-cooked kale is tough and stringy.',
          'Squeeze out the excess water and chop the kale very finely, so there are no whole leaves or long strands.',
          'Stir the chopped kale through a soft food baby already eats — a mash, a soft grain, or egg — then cool to a safe temperature and serve with no added salt.',
        ],
      },
      '9': {
        textureNote: 'Finely chopped steamed kale folded through a mash, a fritter, or an egg dish so baby can pick it up.',
        steps: [
          'Wash the kale, pull the leaves off the tough center stems, and throw the stems away.',
          'Steam the kale leaves for 5-7 minutes, until dark, limp, and very soft, then squeeze out the excess water.',
          'Chop the kale finely — still no whole leaves or long strands.',
          'Mix it into a mash, an egg dish, or a fritter so baby can pick up the pieces, cool to a safe temperature, and serve with no added salt.',
        ],
      },
      '12': {
        textureNote: 'Chopped tender kale as a small side, or mixed through the family meal.',
        steps: [
          'Wash the kale, pull the leaves off the tough center stems, and throw the stems away.',
          'Steam the kale leaves for 4-5 minutes, or wilt them in a covered pan with a splash of water over medium heat for 3-4 minutes, until limp and tender.',
          'Squeeze out the excess water and chop the kale into small pieces.',
          'Serve it as a small side or stir it through the rest of the meal, cooled to a safe temperature, with no added salt.',
        ],
      },
    },
  },
  {
    slug: 'simple-cranberries',
    title: 'Simple cranberries',
    minAgeMonths: 6,
    prepMinutes: 15,
    ironFocus: false,
    ingredients: [{ foodSlug: 'cranberries', quantityNote: '1/2 cup fresh or frozen cranberries' }],
    variants: {
      '6': {
        textureNote:
          'A smooth cranberry mash with no whole berry or loose skin left, swirled through a sweeter soft food baby already eats.',
        steps: [
          'Rinse the cranberries and pick out any stems and any soft or shriveled berries; frozen cranberries can go straight into the pan.',
          'Put them in a small pan with 2-3 tablespoons of water and simmer over medium-low heat for 8-10 minutes, stirring now and then, until every berry has burst and gone soft.',
          'Mash or blend the cranberries until completely smooth, so no whole berry or loose piece of skin is left — a whole cranberry is small, round, and hard.',
          'Cool to a safe temperature and swirl a teaspoon or two of the mash through a sweeter soft food baby already eats, such as oatmeal, yogurt, or mashed pear, with no added sugar.',
        ],
      },
      '9': {
        textureNote: 'A thick cranberry mash stirred through oatmeal, yogurt, or soft mashed fruit for spoon and finger practice.',
        steps: [
          'Rinse the cranberries and pick out any stems and any soft or shriveled berries.',
          'Simmer them with 2-3 tablespoons of water over medium-low heat for 8-10 minutes, stirring now and then, until every berry has burst and gone soft.',
          'Mash the cranberries well with a fork, until no whole berry is left and the skins are broken down.',
          'Cool to a safe temperature and stir the mash through oatmeal, yogurt, or mashed pear or apple, with no added sugar.',
        ],
      },
      '12': {
        textureNote: 'A chunky, unsweetened cranberry mash with every berry burst, as a small tart side or stirred through oatmeal or yogurt.',
        steps: [
          'Rinse the cranberries and pick out any stems and any soft or shriveled berries.',
          'Simmer them with 2-3 tablespoons of water over medium-low heat for 8-10 minutes, until every berry has burst.',
          'Mash the cranberries roughly with a fork, checking that no whole berry is left — cranberries are never served whole or raw.',
          'Cool to a safe temperature and serve a spoonful as a tart side, or stirred through oatmeal or yogurt, with no added sugar.',
        ],
      },
    },
  },
]
