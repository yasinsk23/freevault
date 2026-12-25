"""Curated interactive apps imported from the portfolio playground selection.

Each entry was checked against its official public GitHub repository and live
website before inclusion. Licenses are normalized to SPDX identifiers using the
same alias rules as app.services.verification; entries outside the reviewed
allowlist are kept in QUARANTINED_APPS for audit only.
"""

CURATED_CATEGORIES = [{'name': 'Games & Play',
  'slug': 'games-play',
  'description': 'Playable open-source games, toys, and browser experiments for a quick break or a long '
                 'rabbit hole.',
  'icon': 'gamepad-2',
  'accent': '#fb923c',
  'sort_order': 10},
 {'name': 'Creative Experiments',
  'slug': 'creative-experiments',
  'description': 'Generative art, music toys, visual sketches, and playful experiments built on the open '
                 'web.',
  'icon': 'wand-2',
  'accent': '#c084fc',
  'sort_order': 11}]

CURATED_APPS = [{'name': 'Piskel',
  'slug': 'piskel',
  'category': 'photo-design',
  'license': 'Apache-2.0',
  'short': 'A simple web-based sprite editor for making pixel art and animated sprites.',
  'description': 'A simple web-based sprite editor for making pixel art and animated sprites.\n'
                 '\n'
                 'A playful creative tool that runs fully in the browser - perfect for game art '
                 'experiments.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/piskelapp/piskel',
  'website': 'https://www.piskelapp.com/',
  'download': 'https://github.com/piskelapp/piskel/releases/tag/v0.15.0',
  'docs': 'https://github.com/piskelapp/piskel',
  'version': 'v0.15.0',
  'release_date': '2018-11-25',
  'last_activity': '2026-12-22',
  'stars': 13100,
  'forks': 949,
  'open_issues': 100,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['sprites', 'animation', 'creative'],
  'features': ['A playful creative tool that runs fully in the browser - perfect for game art experiments.',
               'Focus: sprites',
               'Focus: animation',
               'Focus: creative'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 1,
  'source_created': '2012-08-22T00:00:00Z',
  'release_url': 'https://github.com/piskelapp/piskel/releases/tag/v0.15.0',
  'release_tag': 'v0.15.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': '2048',
  'slug': '2048',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'The original sliding-tile puzzle: combine matching numbers and try to reach 2048.',
  'description': 'The original sliding-tile puzzle: combine matching numbers and try to reach 2048.\n'
                 '\n'
                 'A tiny, clean JavaScript game and a classic example of a simple idea done well.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/gabrielecirulli/2048',
  'website': 'https://play2048.co/',
  'download': 'https://play2048.co/',
  'docs': 'https://github.com/gabrielecirulli/2048',
  'version': 'Rolling release',
  'release_date': '2024-10-24',
  'last_activity': '2024-10-24',
  'stars': 13546,
  'forks': 17734,
  'open_issues': 139,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['javascript', 'game', 'open source'],
  'features': ['A tiny, clean JavaScript game and a classic example of a simple idea done well.',
               'Focus: javascript',
               'Focus: game',
               'Focus: open source'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'inactive',
  'days_ago': 0,
  'minutes_ago': 2,
  'source_created': '2014-03-05T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'The Evolution of Trust',
  'slug': 'evolution-of-trust',
  'category': 'education',
  'license': 'CC0-1.0',
  'short': "Nicky Case's playable explanation of the game theory behind trust and cooperation.",
  'description': "Nicky Case's playable explanation of the game theory behind trust and cooperation.\n"
                 '\n'
                 'Makes game theory and decision-making interactive instead of just theoretical.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/ncase/trust',
  'website': 'https://ncase.me/trust/',
  'download': 'https://ncase.me/trust/',
  'docs': 'https://github.com/ncase/trust',
  'version': 'Rolling release',
  'release_date': '2025-12-29',
  'last_activity': '2025-12-29',
  'stars': 6377,
  'forks': 1014,
  'open_issues': 88,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['game theory', 'interactive', 'story'],
  'features': ['Makes game theory and decision-making interactive instead of just theoretical.',
               'Focus: game theory',
               'Focus: interactive',
               'Focus: story'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 3,
  'source_created': '2017-07-24T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Magna Urbis',
  'slug': 'magna-urbis',
  'category': 'games-play',
  'license': 'AGPL-3.0-only',
  'short': 'A procedural generator for fantasy and historical regions and cities, covering terrain, rivers, '
           'roads, streets and roofs in 2D and 3D.',
  'description': 'A procedural generator for fantasy and historical regions and cities, covering terrain, '
                 'rivers, roads, streets and roofs in 2D and 3D.\n'
                 '\n'
                 'Built with Rust/WASM and WebGPU, and able to import OpenStreetMap, Watabou and Azgaar '
                 'maps.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/dunkean/magna-urbis',
  'website': 'https://magna-urbis.org/',
  'download': 'https://github.com/dunkean/magna-urbis/releases/tag/before-beta-2026-12-24',
  'docs': 'https://github.com/dunkean/magna-urbis',
  'version': 'before-beta-2026-12-24',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 97,
  'forks': 15,
  'open_issues': 6,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['worldbuilding', 'maps', 'procedural', 'game'],
  'features': ['Built with Rust/WASM and WebGPU, and able to import OpenStreetMap, Watabou and Azgaar maps.',
               'Focus: worldbuilding',
               'Focus: maps',
               'Focus: procedural'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 4,
  'source_created': '2026-10-02T00:00:00Z',
  'release_url': 'https://github.com/dunkean/magna-urbis/releases/tag/before-beta-2026-12-24',
  'release_tag': 'before-beta-2026-12-24',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Audyn',
  'slug': 'audyn',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'A real-time multiplayer music guessing platform: hear a clip, guess the song and score points as '
           'the round unfolds.',
  'description': 'A real-time multiplayer music guessing platform: hear a clip, guess the song and score '
                 'points as the round unfolds.\n'
                 '\n'
                 'A brand-new open-source party game with low-latency scoring and live player interaction.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Privex-chat/audyn',
  'website': 'https://www.audyn.xyz/',
  'download': 'https://github.com/Privex-chat/audyn/releases/tag/v2.1',
  'docs': 'https://github.com/Privex-chat/audyn',
  'version': 'v2.1',
  'release_date': '2026-08-25',
  'last_activity': '2026-08-03',
  'stars': 8,
  'forks': 3,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['music', 'multiplayer', 'party', 'game'],
  'features': ['A brand-new open-source party game with low-latency scoring and live player interaction.',
               'Focus: music',
               'Focus: multiplayer',
               'Focus: party'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 5,
  'source_created': '2026-03-20T00:00:00Z',
  'release_url': 'https://github.com/Privex-chat/audyn/releases/tag/v2.1',
  'release_tag': 'v2.1',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Send Them a Mission',
  'slug': 'send-them-a-mission',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'Turn any favour into a game quest: write a mission, share the link, and let someone race the '
           'clock to submit proof.',
  'description': 'Turn any favour into a game quest: write a mission, share the link, and let someone race '
                 'the clock to submit proof.\n'
                 '\n'
                 'Launched in December 2026 with English and Bangla support and no account needed.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/shehjadnoor/send-them-a-mission',
  'website': 'https://shehjadnoor.github.io/send-them-a-mission/',
  'download': 'https://shehjadnoor.github.io/send-them-a-mission/',
  'docs': 'https://github.com/shehjadnoor/send-them-a-mission',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 3,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['quests', 'no account', 'pwa', 'game'],
  'features': ['Launched in December 2026 with English and Bangla support and no account needed.',
               'Focus: quests',
               'Focus: no account',
               'Focus: pwa'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 6,
  'source_created': '2026-12-19T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Squash Arena',
  'slug': 'squash-arena',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'A vaporwave-styled 3D Pong game built with React, TypeScript and Three.js.',
  'description': 'A vaporwave-styled 3D Pong game built with React, TypeScript and Three.js.\n'
                 '\n'
                 'A tiny-repo find with a polished vaporwave 3D arcade feel.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/losadgm/squash-arena',
  'website': 'https://losadgm.github.io/squash-arena/',
  'download': 'https://losadgm.github.io/squash-arena/',
  'docs': 'https://github.com/losadgm/squash-arena',
  'version': 'Rolling release',
  'release_date': '2026-10-10',
  'last_activity': '2026-10-10',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['3d', 'arcade', 'pong', 'game'],
  'features': ['A tiny-repo find with a polished vaporwave 3D arcade feel.',
               'Focus: 3d',
               'Focus: arcade',
               'Focus: pong'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 7,
  'source_created': '2026-03-31T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Pose Dino Jump',
  'slug': 'pose-dino-jump',
  'category': 'games-play',
  'license': 'MIT',
  'short': "A browser remake of Chrome's offline T-Rex game controlled entirely by your body: crouch to duck "
           'and hop to jump.',
  'description': "A browser remake of Chrome's offline T-Rex game controlled entirely by your body: crouch "
                 'to duck and hop to jump.\n'
                 '\n'
                 'Uses pose detection through the webcam, with a Turkish-language interface.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/CS0059/pose-dino-jump',
  'website': 'https://pose-dino-jump.vercel.app/',
  'download': 'https://pose-dino-jump.vercel.app/',
  'docs': 'https://github.com/CS0059/pose-dino-jump',
  'version': 'Rolling release',
  'release_date': '2026-05-13',
  'last_activity': '2026-05-13',
  'stars': 3,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['webcam', 'pose detection', 'game'],
  'features': ['Uses pose detection through the webcam, with a Turkish-language interface.',
               'Focus: webcam',
               'Focus: pose detection',
               'Focus: game'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 8,
  'source_created': '2026-05-13T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Raffler',
  'slug': 'raffler',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'A simple browser raffle tool for picking a winner at random, with local storage and a clean, '
           'focused interface.',
  'description': 'A simple browser raffle tool for picking a winner at random, with local storage and a '
                 'clean, focused interface.\n'
                 '\n'
                 'A small side project from 2017 that still works as a quick giveaway picker.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/michaelchadwick/raffler',
  'website': 'https://raffler.neb.host/',
  'download': 'https://github.com/michaelchadwick/raffler/releases/tag/v1.0',
  'docs': 'https://github.com/michaelchadwick/raffler',
  'version': 'v1.0',
  'release_date': '2019-07-22',
  'last_activity': '2026-08-19',
  'stars': 7,
  'forks': 1,
  'open_issues': 1,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['random', 'raffle', 'local storage', 'game'],
  'features': ['A small side project from 2017 that still works as a quick giveaway picker.',
               'Focus: random',
               'Focus: raffle',
               'Focus: local storage'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 9,
  'source_created': '2017-04-10T00:00:00Z',
  'release_url': 'https://github.com/michaelchadwick/raffler/releases/tag/v1.0',
  'release_tag': 'v1.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Osmosmjerka',
  'slug': 'osmosmjerka',
  'category': 'games-play',
  'license': 'Apache-2.0',
  'short': 'A web-based word search game with a language-learning twist, letting you create and play word '
           'search puzzles.',
  'description': 'A web-based word search game with a language-learning twist, letting you create and play '
                 'word search puzzles.\n'
                 '\n'
                 'Actively updated through December 2026 and useful for practising vocabulary.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/bartekmp/osmosmjerka',
  'website': 'https://osmosmjerka.app/',
  'download': 'https://github.com/bartekmp/osmosmjerka/releases/tag/v1.53.8',
  'docs': 'https://github.com/bartekmp/osmosmjerka',
  'version': 'v1.53.8',
  'release_date': '2026-12-22',
  'last_activity': '2026-12-22',
  'stars': 4,
  'forks': 1,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['word search', 'languages', 'puzzle', 'game'],
  'features': ['Actively updated through December 2026 and useful for practising vocabulary.',
               'Focus: word search',
               'Focus: languages',
               'Focus: puzzle'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 10,
  'source_created': '2025-06-24T00:00:00Z',
  'release_url': 'https://github.com/bartekmp/osmosmjerka/releases/tag/v1.53.8',
  'release_tag': 'v1.53.8',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Imposter',
  'slug': 'imposter',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'A social deduction word game where players compare clues and try to identify the imposter among '
           'them.',
  'description': 'A social deduction word game where players compare clues and try to identify the imposter '
                 'among them.\n'
                 '\n'
                 'A compact multiplayer party game built with Next.js and React.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/noluyorAbi/imposter',
  'website': 'https://imposter.adatepe.dev/',
  'download': 'https://imposter.adatepe.dev/',
  'docs': 'https://github.com/noluyorAbi/imposter',
  'version': 'Rolling release',
  'release_date': '2026-01-06',
  'last_activity': '2026-01-06',
  'stars': 1,
  'forks': 0,
  'open_issues': 3,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['word game', 'deduction', 'multiplayer', 'game'],
  'features': ['A compact multiplayer party game built with Next.js and React.',
               'Focus: word game',
               'Focus: deduction',
               'Focus: multiplayer'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 11,
  'source_created': '2025-08-31T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': '14-0: The IPL Challenge',
  'slug': '14-0-challenge',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'Draft IPL legends into a superteam and try to complete a perfect 14-0 season against projected '
           'IPL 2026 squads.',
  'description': 'Draft IPL legends into a superteam and try to complete a perfect 14-0 season against '
                 'projected IPL 2026 squads.\n'
                 '\n'
                 'A fun cricket stats experiment that turns squad building into a challenge.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/guptarakshit/the14-0challenge',
  'website': 'https://the14-0challenge.netlify.app/',
  'download': 'https://github.com/guptarakshit/the14-0challenge/releases/tag/v1.3.0',
  'docs': 'https://github.com/guptarakshit/the14-0challenge',
  'version': 'v1.3.0',
  'release_date': '2026-06-10',
  'last_activity': '2026-06-14',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['cricket', 'ipl', 'draft', 'game'],
  'features': ['A fun cricket stats experiment that turns squad building into a challenge.',
               'Focus: cricket',
               'Focus: ipl',
               'Focus: draft'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 12,
  'source_created': '2026-06-09T00:00:00Z',
  'release_url': 'https://github.com/guptarakshit/the14-0challenge/releases/tag/v1.3.0',
  'release_tag': 'v1.3.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Open-Trivia',
  'slug': 'open-trivia',
  'category': 'games-play',
  'license': 'Apache-2.0',
  'short': 'An open-source trivia app you can host with Docker to study, quiz yourself or challenge friends.',
  'description': 'An open-source trivia app you can host with Docker to study, quiz yourself or challenge '
                 'friends.\n'
                 '\n'
                 'A classroom-friendly trivia platform with a self-hosted setup.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Gamedirection/Open-Trivia',
  'website': 'https://trivia.gamedirection.net/',
  'download': 'https://trivia.gamedirection.net/',
  'docs': 'https://github.com/Gamedirection/Open-Trivia',
  'version': 'Rolling release',
  'release_date': '2026-08-18',
  'last_activity': '2026-08-18',
  'stars': 2,
  'forks': 1,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['trivia', 'classroom', 'docker', 'game'],
  'features': ['A classroom-friendly trivia platform with a self-hosted setup.',
               'Focus: trivia',
               'Focus: classroom',
               'Focus: docker'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 13,
  'source_created': '2026-02-19T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Hearthlight',
  'slug': 'hearthlight',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'A cozy procedural pixel-art adventure demo with ten chapters, eight heroes and Party Mode for '
           'one to eight players.',
  'description': 'A cozy procedural pixel-art adventure demo with ten chapters, eight heroes and Party Mode '
                 'for one to eight players.\n'
                 '\n'
                 'Supports phones as controllers, so it works as a shared-screen party game.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Hearthlight/hearthlight.github.io',
  'website': 'https://hearthlight.github.io/',
  'download': 'https://github.com/Hearthlight/hearthlight.github.io/releases/tag/v1.1.0',
  'docs': 'https://github.com/Hearthlight/hearthlight.github.io',
  'version': 'v1.1.0',
  'release_date': '2026-09-29',
  'last_activity': '2026-10-11',
  'stars': 36,
  'forks': 13,
  'open_issues': 17,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['pixel art', 'adventure', 'party', 'game'],
  'features': ['Supports phones as controllers, so it works as a shared-screen party game.',
               'Focus: pixel art',
               'Focus: adventure',
               'Focus: party'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 14,
  'source_created': '2026-09-28T00:00:00Z',
  'release_url': 'https://github.com/Hearthlight/hearthlight.github.io/releases/tag/v1.1.0',
  'release_tag': 'v1.1.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Yacht Dice',
  'slug': 'yacht-dice',
  'category': 'games-play',
  'license': 'GPL-3.0-only',
  'short': 'A Yacht-family dice game with Classic and Color rules, three ways to play and seven computer '
           'opponents.',
  'description': 'A Yacht-family dice game with Classic and Color rules, three ways to play and seven '
                 'computer opponents.\n'
                 '\n'
                 'Installable as an offline web app and playable solo against varied AI opponents.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/nikolaygekht/yacht5dice',
  'website': 'https://robustagile.com/yacht/',
  'download': 'https://robustagile.com/yacht/',
  'docs': 'https://github.com/nikolaygekht/yacht5dice',
  'version': 'Rolling release',
  'release_date': '2026-12-20',
  'last_activity': '2026-12-20',
  'stars': 75,
  'forks': 73,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['dice', 'ai opponents', 'offline', 'game'],
  'features': ['Installable as an offline web app and playable solo against varied AI opponents.',
               'Focus: dice',
               'Focus: ai opponents',
               'Focus: offline'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 15,
  'source_created': '2026-11-12T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'typepper',
  'slug': 'typepper',
  'category': 'games-play',
  'license': 'GPL-3.0-only',
  'short': 'A spicy typing game and typing test for the terminal and browser, with sprint, blitz, zen, '
           'survival and floor-is-lava modes.',
  'description': 'A spicy typing game and typing test for the terminal and browser, with sprint, blitz, zen, '
                 'survival and floor-is-lava modes.\n'
                 '\n'
                 'Built in Rust and compiled to WebAssembly for the browser version.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/leodiegues/typepper',
  'website': 'https://typepper.com/',
  'download': 'https://github.com/leodiegues/typepper/releases/tag/v0.6.0',
  'docs': 'https://github.com/leodiegues/typepper',
  'version': 'v0.6.0',
  'release_date': '2026-10-25',
  'last_activity': '2026-11-24',
  'stars': 37,
  'forks': 2,
  'open_issues': 6,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['typing', 'wpm', 'game'],
  'features': ['Built in Rust and compiled to WebAssembly for the browser version.',
               'Focus: typing',
               'Focus: wpm',
               'Focus: game'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 16,
  'source_created': '2026-10-15T00:00:00Z',
  'release_url': 'https://github.com/leodiegues/typepper/releases/tag/v0.6.0',
  'release_tag': 'v0.6.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Ninja Name',
  'slug': 'ninja-name',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'A tiny web app that turns your name into a ninja name.',
  'description': 'A tiny web app that turns your name into a ninja name.\n'
                 '\n'
                 'A simple vanilla-JavaScript toy that has been working since 2022.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/waterrmalann/ninja-name',
  'website': 'https://waterrmalann.github.io/ninja-name/',
  'download': 'https://waterrmalann.github.io/ninja-name/',
  'docs': 'https://github.com/waterrmalann/ninja-name',
  'version': 'Rolling release',
  'release_date': '2022-11-28',
  'last_activity': '2022-11-28',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['generator', 'fun', 'vanilla js', 'game'],
  'features': ['A simple vanilla-JavaScript toy that has been working since 2022.',
               'Focus: generator',
               'Focus: fun',
               'Focus: vanilla js'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'inactive',
  'days_ago': 0,
  'minutes_ago': 17,
  'source_created': '2022-11-26T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Pixel Pass',
  'slug': 'pixel-pass',
  'category': 'photo-design',
  'license': 'GPL-3.0-only',
  'short': 'Turn a painting or photo into pixel art right in your browser, with all processing done locally '
           'on your device.',
  'description': 'Turn a painting or photo into pixel art right in your browser, with all processing done '
                 'locally on your device.\n'
                 '\n'
                 'A fresh October 2026 tool that turns images into pixel art without uploading them.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/iromoto-dev/pixelpass',
  'website': 'https://pixelpass.iromoto.dev/',
  'download': 'https://pixelpass.iromoto.dev/',
  'docs': 'https://github.com/iromoto-dev/pixelpass',
  'version': 'Rolling release',
  'release_date': '2026-11-19',
  'last_activity': '2026-11-19',
  'stars': 17,
  'forks': 3,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['pixel art', 'images', 'local-first'],
  'features': ['A fresh October 2026 tool that turns images into pixel art without uploading them.',
               'Focus: pixel art',
               'Focus: images',
               'Focus: local-first'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 18,
  'source_created': '2026-10-17T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'ASCII Studio',
  'slug': 'ascii-studio',
  'category': 'photo-design',
  'license': 'MIT',
  'short': 'A browser-native ASCII art generator and video-to-ASCII converter with a large animated art '
           'library, 3D lighting and an MCP server.',
  'description': 'A browser-native ASCII art generator and video-to-ASCII converter with a large animated '
                 'art library, 3D lighting and an MCP server.\n'
                 '\n'
                 'Launched in November 2026 and handy for retro-style text and image experiments.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/enabled404/ascii-studio',
  'website': 'https://asciipro.vercel.app/',
  'download': 'https://github.com/enabled404/ascii-studio/releases/tag/v3.3.0',
  'docs': 'https://github.com/enabled404/ascii-studio',
  'version': 'v3.3.0',
  'release_date': '2026-12-11',
  'last_activity': '2026-12-11',
  'stars': 42,
  'forks': 4,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['ascii', 'video', 'creative'],
  'features': ['Launched in November 2026 and handy for retro-style text and image experiments.',
               'Focus: ascii',
               'Focus: video',
               'Focus: creative'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 19,
  'source_created': '2026-11-15T00:00:00Z',
  'release_url': 'https://github.com/enabled404/ascii-studio/releases/tag/v3.3.0',
  'release_tag': 'v3.3.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Cota',
  'slug': 'cota',
  'category': 'photo-design',
  'license': 'Apache-2.0',
  'short': 'Free 2D and 3D CAD that runs in the browser, with a command line, DWG open/save, 3D solids, '
           'dimensions and PDF drawing sheets.',
  'description': 'Free 2D and 3D CAD that runs in the browser, with a command line, DWG open/save, 3D '
                 'solids, dimensions and PDF drawing sheets.\n'
                 '\n'
                 'A full-featured design tool with no install and no account required.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/mxchristian17/cota',
  'website': 'https://mxchristian17.github.io/cota/',
  'download': 'https://github.com/mxchristian17/cota/releases/tag/v2.84.0',
  'docs': 'https://github.com/mxchristian17/cota',
  'version': 'v2.84.0',
  'release_date': '2026-12-23',
  'last_activity': '2026-12-23',
  'stars': 28,
  'forks': 6,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['cad', '3d', 'engineering'],
  'features': ['A full-featured design tool with no install and no account required.',
               'Focus: cad',
               'Focus: 3d',
               'Focus: engineering'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 20,
  'source_created': '2026-10-21T00:00:00Z',
  'release_url': 'https://github.com/mxchristian17/cota/releases/tag/v2.84.0',
  'release_tag': 'v2.84.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Joy Ride',
  'slug': 'joy-ride',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'A playful WebGL2 driving toy that turns any web page into a physics playground with one script.',
  'description': 'A playful WebGL2 driving toy that turns any web page into a physics playground with one '
                 'script.\n'
                 '\n'
                 'Recently updated in December 2026 and built on fluid physics, racing and WebGL2.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/jakiestfu/joy-ride',
  'website': 'https://jakiestfu.github.io/joy-ride/',
  'download': 'https://jakiestfu.github.io/joy-ride/',
  'docs': 'https://github.com/jakiestfu/joy-ride',
  'version': 'Rolling release',
  'release_date': '2026-12-13',
  'last_activity': '2026-12-13',
  'stars': 47,
  'forks': 7,
  'open_issues': 4,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['physics', 'cars', 'webgl', 'game'],
  'features': ['Recently updated in December 2026 and built on fluid physics, racing and WebGL2.',
               'Focus: physics',
               'Focus: cars',
               'Focus: webgl'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 21,
  'source_created': '2026-10-28T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'p5.js Web Editor',
  'slug': 'p5-web-editor',
  'category': 'development',
  'license': 'LGPL-2.1-only',
  'short': 'The official p5.js web editor for writing, running, sharing and remixing p5.js sketches directly '
           'in the browser.',
  'description': 'The official p5.js web editor for writing, running, sharing and remixing p5.js sketches '
                 'directly in the browser.\n'
                 '\n'
                 'A great starting point for creative coding without installing anything.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/processing/p5.js-web-editor',
  'website': 'https://editor.p5js.org/',
  'download': 'https://github.com/processing/p5.js-web-editor/releases/tag/v2.22.16',
  'docs': 'https://github.com/processing/p5.js-web-editor',
  'version': 'v2.22.16',
  'release_date': '2026-12-16',
  'last_activity': '2026-12-24',
  'stars': 1728,
  'forks': 1746,
  'open_issues': 486,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['p5.js', 'creative coding', 'editor'],
  'features': ['A great starting point for creative coding without installing anything.',
               'Focus: p5.js',
               'Focus: creative coding',
               'Focus: editor'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 22,
  'source_created': '2016-05-03T00:00:00Z',
  'release_url': 'https://github.com/processing/p5.js-web-editor/releases/tag/v2.22.16',
  'release_tag': 'v2.22.16',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Little Toys',
  'slug': 'little-toys',
  'category': 'games-play',
  'license': 'MIT',
  'short': 'A small collection of front-end toys you can play with online or embed in your own page, '
           'including a snowy Christmas scene with snowballs and fireworks.',
  'description': 'A small collection of front-end toys you can play with online or embed in your own page, '
                 'including a snowy Christmas scene with snowballs and fireworks.\n'
                 '\n'
                 'Released in December 2026 with a Chinese-language interface.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Sia-Archer/little-toys',
  'website': 'https://sia-archer.github.io/little-toys/',
  'download': 'https://sia-archer.github.io/little-toys/',
  'docs': 'https://github.com/Sia-Archer/little-toys',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 9,
  'forks': 2,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['toys', 'canvas', 'embeddable', 'game'],
  'features': ['Released in December 2026 with a Chinese-language interface.',
               'Focus: toys',
               'Focus: canvas',
               'Focus: embeddable'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 23,
  'source_created': '2026-12-22T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'CyberCity',
  'slug': 'cybercity',
  'category': 'creative-experiments',
  'license': 'AGPL-3.0-only',
  'short': 'Walkable worlds drawn entirely in text characters, including a rain-lit cyberpunk city, a '
           'frontier town, the Moon and a castle town, all in one HTML file.',
  'description': 'Walkable worlds drawn entirely in text characters, including a rain-lit cyberpunk city, a '
                 'frontier town, the Moon and a castle town, all in one HTML file.\n'
                 '\n'
                 'A one-file creative-coding project that turns ASCII characters into explorable places.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/MiguelCarino/CyberCity',
  'website': 'https://cybercity.carino.systems/',
  'download': 'https://cybercity.carino.systems/',
  'docs': 'https://github.com/MiguelCarino/CyberCity',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 67,
  'forks': 5,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['ascii', 'cyberpunk', 'creative coding'],
  'features': ['A one-file creative-coding project that turns ASCII characters into explorable places.',
               'Focus: ascii',
               'Focus: cyberpunk',
               'Focus: creative coding'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 24,
  'source_created': '2026-08-16T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Sakura Fantasy',
  'slug': 'sakura-fantasy',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'A boat journey through a Japanese river valley across four seasons and any hour of the day, '
           'rendered live in the browser with three.js.',
  'description': 'A boat journey through a Japanese river valley across four seasons and any hour of the '
                 'day, rendered live in the browser with three.js.\n'
                 '\n'
                 'A recent WebGL scene with procedural scenery and generative music.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/billpwchan/sakura-fantasy',
  'website': 'https://sakura.billpwchan.art/',
  'download': 'https://github.com/billpwchan/sakura-fantasy/releases/tag/joya-2026',
  'docs': 'https://github.com/billpwchan/sakura-fantasy',
  'version': 'joya-2026',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 173,
  'forks': 20,
  'open_issues': 1,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['three.js', 'procedural', 'music'],
  'features': ['A recent WebGL scene with procedural scenery and generative music.',
               'Focus: three.js',
               'Focus: procedural',
               'Focus: music'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 25,
  'source_created': '2026-10-04T00:00:00Z',
  'release_url': 'https://github.com/billpwchan/sakura-fantasy/releases/tag/joya-2026',
  'release_tag': 'joya-2026',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Utsuroi',
  'slug': 'utsuroi',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'A Kyoto house and garden walked from first light to last: scroll is the clock in this live '
           'three.js scene with baked light, scanned stone and trees and four seasons.',
  'description': 'A Kyoto house and garden walked from first light to last: scroll is the clock in this live '
                 'three.js scene with baked light, scanned stone and trees and four seasons.\n'
                 '\n'
                 'Part interactive film, part scrollytelling experiment.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/billpwchan/utsuroi',
  'website': 'https://utsuroi.billpwchan.art/',
  'download': 'https://github.com/billpwchan/utsuroi/releases/tag/v1.0.0',
  'docs': 'https://github.com/billpwchan/utsuroi',
  'version': 'v1.0.0',
  'release_date': '2026-11-09',
  'last_activity': '2026-12-24',
  'stars': 4,
  'forks': 1,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['kyoto', 'scroll', 'three.js'],
  'features': ['Part interactive film, part scrollytelling experiment.',
               'Focus: kyoto',
               'Focus: scroll',
               'Focus: three.js'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 26,
  'source_created': '2026-10-04T00:00:00Z',
  'release_url': 'https://github.com/billpwchan/utsuroi/releases/tag/v1.0.0',
  'release_tag': 'v1.0.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'NEON ZENITH',
  'slug': 'neon-zenith',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'A rain-soaked vertical cyberpunk city you can fly through in the browser, built with three.js '
           'WebGPU, TSL and a baked Hong Kong night market.',
  'description': 'A rain-soaked vertical cyberpunk city you can fly through in the browser, built with '
                 'three.js WebGPU, TSL and a baked Hong Kong night market.\n'
                 '\n'
                 'Includes procedural megacity scenery and time trials.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/billpwchan/neon-zenith',
  'website': 'https://zenith.billpwchan.art/',
  'download': 'https://github.com/billpwchan/neon-zenith/releases/tag/v1.0.0',
  'docs': 'https://github.com/billpwchan/neon-zenith',
  'version': 'v1.0.0',
  'release_date': '2026-11-09',
  'last_activity': '2026-12-24',
  'stars': 87,
  'forks': 12,
  'open_issues': 1,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['cyberpunk', 'webgpu', 'game'],
  'features': ['Includes procedural megacity scenery and time trials.',
               'Focus: cyberpunk',
               'Focus: webgpu',
               'Focus: game'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 27,
  'source_created': '2026-10-03T00:00:00Z',
  'release_url': 'https://github.com/billpwchan/neon-zenith/releases/tag/v1.0.0',
  'release_tag': 'v1.0.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Stims',
  'slug': 'stims',
  'category': 'creative-experiments',
  'license': 'Unlicense',
  'short': 'Play and live-edit MilkDrop presets in your browser with the original .milk files, any audio '
           'source and shareable links.',
  'description': 'Play and live-edit MilkDrop presets in your browser with the original .milk files, any '
                 'audio source and shareable links.\n'
                 '\n'
                 'An open-source project for stimming and audio-reactive visuals with original MilkDrop '
                 'presets.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/zz-plant/stims',
  'website': 'https://toil.fyi/',
  'download': 'https://github.com/zz-plant/stims/releases/tag/v1.5.0',
  'docs': 'https://github.com/zz-plant/stims',
  'version': 'v1.5.0',
  'release_date': '2026-11-04',
  'last_activity': '2026-12-24',
  'stars': 20,
  'forks': 1,
  'open_issues': 24,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['music visualizer', 'milkdrop', 'webgl'],
  'features': ['An open-source project for stimming and audio-reactive visuals with original MilkDrop '
               'presets.',
               'Focus: music visualizer',
               'Focus: milkdrop',
               'Focus: webgl'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 28,
  'source_created': '2024-10-06T00:00:00Z',
  'release_url': 'https://github.com/zz-plant/stims/releases/tag/v1.5.0',
  'release_tag': 'v1.5.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Drift Music',
  'slug': 'drift-music',
  'category': 'creative-experiments',
  'license': 'GPL-3.0-only',
  'short': 'Original music composed live on your device from randomness, maths and probability: endless '
           'lofi, piano, jazz, strings and raga.',
  'description': 'Original music composed live on your device from randomness, maths and probability: '
                 'endless lofi, piano, jazz, strings and raga.\n'
                 '\n'
                 'No AI and no server; works offline and was launched in December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/spignelon/driftmusic',
  'website': 'https://music.ujjawalsaini.com/',
  'download': 'https://music.ujjawalsaini.com/',
  'docs': 'https://github.com/spignelon/driftmusic',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 2,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['generative music', 'web audio', 'offline'],
  'features': ['No AI and no server; works offline and was launched in December 2026.',
               'Focus: generative music',
               'Focus: web audio',
               'Focus: offline'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 29,
  'source_created': '2026-12-23T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'LumaWeave',
  'slug': 'lumaweave',
  'category': 'creative-experiments',
  'license': 'Apache-2.0',
  'short': 'Turn hand gestures into animated light trails, orbiting digits and linked halos using real-time '
           'webcam tracking in the browser.',
  'description': 'Turn hand gestures into animated light trails, orbiting digits and linked halos using '
                 'real-time webcam tracking in the browser.\n'
                 '\n'
                 'Launched in December 2026 and built with Canvas, MediaPipe hand tracking and WebAssembly.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/H0NEYP0T-466/LumaWeave',
  'website': 'https://h0neyp0t-466.github.io/LumaWeave/',
  'download': 'https://h0neyp0t-466.github.io/LumaWeave/',
  'docs': 'https://github.com/H0NEYP0T-466/LumaWeave',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['hand tracking', 'canvas', 'interactive art'],
  'features': ['Launched in December 2026 and built with Canvas, MediaPipe hand tracking and WebAssembly.',
               'Focus: hand tracking',
               'Focus: canvas',
               'Focus: interactive art'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 30,
  'source_created': '2026-12-24T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Swarm',
  'slug': 'swarm',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'Turn images, text or your webcam feed into a living 3D particle swarm with on-device depth '
           'estimation and sound reactivity.',
  'description': 'Turn images, text or your webcam feed into a living 3D particle swarm with on-device depth '
                 'estimation and sound reactivity.\n'
                 '\n'
                 'Runs entirely in the browser and was updated in December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/bernhardbrugger/swarm',
  'website': 'https://bernhardbrugger.github.io/swarm/',
  'download': 'https://bernhardbrugger.github.io/swarm/',
  'docs': 'https://github.com/bernhardbrugger/swarm',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['particles', 'webgl', 'depth ai'],
  'features': ['Runs entirely in the browser and was updated in December 2026.',
               'Focus: particles',
               'Focus: webgl',
               'Focus: depth ai'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 31,
  'source_created': '2026-11-06T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'EIGENGRAU',
  'slug': 'eigengrau',
  'category': 'creative-experiments',
  'license': 'Unlicense',
  'short': 'An endless psychedelic demo that makes itself up as it goes, built with TypeScript and WebGL2.',
  'description': 'An endless psychedelic demo that makes itself up as it goes, built with TypeScript and '
                 'WebGL2.\n'
                 '\n'
                 'A fresh December 2026 release in the generative-art and demoscene spirit.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/ukslim/eigengrau',
  'website': 'https://john.hartnup.uk/eigengrau/',
  'download': 'https://john.hartnup.uk/eigengrau/',
  'docs': 'https://github.com/ukslim/eigengrau',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 2,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['demoscene', 'webgl2', 'generative'],
  'features': ['A fresh December 2026 release in the generative-art and demoscene spirit.',
               'Focus: demoscene',
               'Focus: webgl2',
               'Focus: generative'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 32,
  'source_created': '2026-12-23T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Landskip',
  'slug': 'landskip',
  'category': 'creative-experiments',
  'license': 'GPL-3.0-only',
  'short': 'A seeded, painted world to watch, populated with real plants and animals from one region of the '
           'Earth.',
  'description': 'A seeded, painted world to watch, populated with real plants and animals from one region '
                 'of the Earth.\n'
                 '\n'
                 'A recent three.js and WebGL experiment that was updated in December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Klaboukes/Landskip',
  'website': 'https://klaboukes.github.io/Landskip/',
  'download': 'https://github.com/Klaboukes/Landskip/releases/tag/giraffe-2026-12-21',
  'docs': 'https://github.com/Klaboukes/Landskip',
  'version': 'giraffe-2026-12-21',
  'release_date': '2026-12-21',
  'last_activity': '2026-12-24',
  'stars': 2,
  'forks': 0,
  'open_issues': 1,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['three.js', 'worldbuilding', 'ambient'],
  'features': ['A recent three.js and WebGL experiment that was updated in December 2026.',
               'Focus: three.js',
               'Focus: worldbuilding',
               'Focus: ambient'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 33,
  'source_created': '2026-12-08T00:00:00Z',
  'release_url': 'https://github.com/Klaboukes/Landskip/releases/tag/giraffe-2026-12-21',
  'release_tag': 'giraffe-2026-12-21',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'The Planet Thinks',
  'slug': 'the-planet-thinks',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'Watch Wikipedia being edited in real time on a 3D globe.',
  'description': 'Watch Wikipedia being edited in real time on a 3D globe.\n'
                 '\n'
                 'Turns live Wikimedia event streams into a data visualization and generative art piece.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/alekcac/the-planet-thinks',
  'website': 'https://theplanetthinks.com/',
  'download': 'https://theplanetthinks.com/',
  'docs': 'https://github.com/alekcac/the-planet-thinks',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 3,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['data viz', 'wikipedia', 'three.js'],
  'features': ['Turns live Wikimedia event streams into a data visualization and generative art piece.',
               'Focus: data viz',
               'Focus: wikipedia',
               'Focus: three.js'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 34,
  'source_created': '2026-06-14T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'asobi',
  'slug': 'asobi',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'Creative coding in Ruby: turn numbers, arrays and your own objects into SVG art and looping '
           'animations that react to clicks and sound.',
  'description': 'Creative coding in Ruby: turn numbers, arrays and your own objects into SVG art and '
                 'looping animations that react to clicks and sound.\n'
                 '\n'
                 'Runs in the browser through ruby.wasm with zero dependencies.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Hayato1031/asobi',
  'website': 'https://asobi.myura.me/',
  'download': 'https://github.com/Hayato1031/asobi/releases/tag/v0.4.2',
  'docs': 'https://github.com/Hayato1031/asobi',
  'version': 'v0.4.2',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 47,
  'forks': 2,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['ruby', 'svg', 'live coding'],
  'features': ['Runs in the browser through ruby.wasm with zero dependencies.',
               'Focus: ruby',
               'Focus: svg',
               'Focus: live coding'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 35,
  'source_created': '2026-11-11T00:00:00Z',
  'release_url': 'https://github.com/Hayato1031/asobi/releases/tag/v0.4.2',
  'release_tag': 'v0.4.2',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Fractal Forge',
  'slug': 'fractal-forge',
  'category': 'creative-experiments',
  'license': 'Apache-2.0',
  'short': 'An open-source 2D and 3D fractal explorer built with Flutter, with over 1,000 fractals, GPU '
           'rendering and deep zoom.',
  'description': 'An open-source 2D and 3D fractal explorer built with Flutter, with over 1,000 fractals, '
                 'GPU rendering and deep zoom.\n'
                 '\n'
                 'Includes Mandelbrot and Julia sets in a cross-platform app.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/TrebuchetDynamics/fractal-forge',
  'website': 'https://fractal.trebuchetdynamics.com/',
  'download': 'https://github.com/TrebuchetDynamics/fractal-forge/releases/tag/v1.2.2',
  'docs': 'https://github.com/TrebuchetDynamics/fractal-forge',
  'version': 'v1.2.2',
  'release_date': '2026-12-22',
  'last_activity': '2026-12-24',
  'stars': 10,
  'forks': 1,
  'open_issues': 6,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['fractals', 'gpu', 'explorer'],
  'features': ['Includes Mandelbrot and Julia sets in a cross-platform app.',
               'Focus: fractals',
               'Focus: gpu',
               'Focus: explorer'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 36,
  'source_created': '2026-02-07T00:00:00Z',
  'release_url': 'https://github.com/TrebuchetDynamics/fractal-forge/releases/tag/v1.2.2',
  'release_tag': 'v1.2.2',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Internet Junk Drawer',
  'slug': 'internet-junk-drawer',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'A small public internet junk drawer for strange experiments, tiny artifacts and ideas that did '
           'not need to exist.',
  'description': 'A small public internet junk drawer for strange experiments, tiny artifacts and ideas that '
                 'did not need to exist.\n'
                 '\n'
                 'A deliberately weird static site updated through December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/NagisaSano/Internet-junk-drawer',
  'website': 'https://nagisasano.github.io/Internet-junk-drawer/',
  'download': 'https://nagisasano.github.io/Internet-junk-drawer/',
  'docs': 'https://github.com/NagisaSano/Internet-junk-drawer',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['weird web', 'experiments', 'static site'],
  'features': ['A deliberately weird static site updated through December 2026.',
               'Focus: weird web',
               'Focus: experiments',
               'Focus: static site'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 37,
  'source_created': '2026-03-22T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'PRO Threads',
  'slug': 'pro-threads',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'An animated WebGL wallpaper that weaves letters from threads of light, with a full A-Z typeface, '
           'palettes and a live shader.',
  'description': 'An animated WebGL wallpaper that weaves letters from threads of light, with a full A-Z '
                 'typeface, palettes and a live shader.\n'
                 '\n'
                 'Inspired by the MacBook Pro PROLED XDR wallpaper.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/kubai087/pro-threads',
  'website': 'https://www.kubai.design/pro-threads/',
  'download': 'https://www.kubai.design/pro-threads/',
  'docs': 'https://github.com/kubai087/pro-threads',
  'version': 'Rolling release',
  'release_date': '2026-11-05',
  'last_activity': '2026-11-05',
  'stars': 91,
  'forks': 9,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['typography', 'wallpaper', 'webgl'],
  'features': ['Inspired by the MacBook Pro PROLED XDR wallpaper.',
               'Focus: typography',
               'Focus: wallpaper',
               'Focus: webgl'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 38,
  'source_created': '2026-10-30T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Afterglyph',
  'slug': 'afterglyph',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'Turn any image, GIF or video into glowing glyph art you can spin in 3D, all in a single HTML '
           'file in the browser.',
  'description': 'Turn any image, GIF or video into glowing glyph art you can spin in 3D, all in a single '
                 'HTML file in the browser.\n'
                 '\n'
                 'A compact WebGL experiment launched in November 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/winchxyz/afterglyph',
  'website': 'https://winchxyz.github.io/afterglyph/',
  'download': 'https://winchxyz.github.io/afterglyph/',
  'docs': 'https://github.com/winchxyz/afterglyph',
  'version': 'Rolling release',
  'release_date': '2026-11-15',
  'last_activity': '2026-11-15',
  'stars': 65,
  'forks': 8,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['ascii art', '3d', 'webgl'],
  'features': ['A compact WebGL experiment launched in November 2026.',
               'Focus: ascii art',
               'Focus: 3d',
               'Focus: webgl'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 39,
  'source_created': '2026-11-10T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Koi Pond Garden',
  'slug': 'koi-pond-garden',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'An interactive Japanese koi pond garden rendered in real time with Three.js in one HTML file, '
           'with no build step or external assets.',
  'description': 'An interactive Japanese koi pond garden rendered in real time with Three.js in one HTML '
                 'file, with no build step or external assets.\n'
                 '\n'
                 'A calm little WebGL scene from September 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/souranyp-stack/koi-pond-garden',
  'website': 'https://souranyp-stack.github.io/koi-pond-garden/',
  'download': 'https://souranyp-stack.github.io/koi-pond-garden/',
  'docs': 'https://github.com/souranyp-stack/koi-pond-garden',
  'version': 'Rolling release',
  'release_date': '2026-09-27',
  'last_activity': '2026-09-27',
  'stars': 59,
  'forks': 20,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['koi pond', 'three.js', 'relaxing'],
  'features': ['A calm little WebGL scene from September 2026.',
               'Focus: koi pond',
               'Focus: three.js',
               'Focus: relaxing'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 40,
  'source_created': '2026-09-27T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Starlit Christmas Tree',
  'slug': 'starlit-christmas-tree',
  'category': 'creative-experiments',
  'license': 'Apache-2.0',
  'short': 'A gesture-interactive Christmas tree: close your fist to gather it into a tree and open your '
           'hand to scatter it into stardust.',
  'description': 'A gesture-interactive Christmas tree: close your fist to gather it into a tree and open '
                 'your hand to scatter it into stardust.\n'
                 '\n'
                 'Includes four colour palettes and works on phones and desktops, with a Chinese-language '
                 'interface.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/wangxj26/starlit-christmas-tree',
  'website': 'https://wangxj26.github.io/starlit-christmas-tree/',
  'download': 'https://wangxj26.github.io/starlit-christmas-tree/',
  'docs': 'https://github.com/wangxj26/starlit-christmas-tree',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 52,
  'forks': 14,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['hand tracking', 'holiday', 'shaders'],
  'features': ['Includes four colour palettes and works on phones and desktops, with a Chinese-language '
               'interface.',
               'Focus: hand tracking',
               'Focus: holiday',
               'Focus: shaders'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 41,
  'source_created': '2026-11-29T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Moyun',
  'slug': 'moyun',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'A breathing sheet of rice paper with real-time GPU ink fluid, a pentatonic guqin and an '
           'invisible hand that paints a new landscape each time.',
  'description': 'A breathing sheet of rice paper with real-time GPU ink fluid, a pentatonic guqin and an '
                 'invisible hand that paints a new landscape each time.\n'
                 '\n'
                 'An audiovisual Chinese-ink experiment from September 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/axtonliu/moyun',
  'website': 'https://axtonliu.github.io/moyun/',
  'download': 'https://axtonliu.github.io/moyun/',
  'docs': 'https://github.com/axtonliu/moyun',
  'version': 'Rolling release',
  'release_date': '2026-09-24',
  'last_activity': '2026-09-24',
  'stars': 34,
  'forks': 9,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['ink art', 'fluid simulation', 'web audio'],
  'features': ['An audiovisual Chinese-ink experiment from September 2026.',
               'Focus: ink art',
               'Focus: fluid simulation',
               'Focus: web audio'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 42,
  'source_created': '2026-09-24T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'AstrobotanyJS',
  'slug': 'astrobotany',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'Alien plants for three.js, grown from a seed: trees, corals, flowers, mushrooms and stranger '
           'things that breathe, glow and move.',
  'description': 'Alien plants for three.js, grown from a seed: trees, corals, flowers, mushrooms and '
                 'stranger things that breathe, glow and move.\n'
                 '\n'
                 'A procedural-generation playground launched in December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/AdamJSturrock/AstrobotanyJS',
  'website': 'https://adamjsturrock.github.io/AstrobotanyJS/',
  'download': 'https://adamjsturrock.github.io/AstrobotanyJS/',
  'docs': 'https://github.com/AdamJSturrock/AstrobotanyJS',
  'version': 'Rolling release',
  'release_date': '2026-12-23',
  'last_activity': '2026-12-23',
  'stars': 58,
  'forks': 13,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['procedural', 'plants', 'three.js'],
  'features': ['A procedural-generation playground launched in December 2026.',
               'Focus: procedural',
               'Focus: plants',
               'Focus: three.js'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 43,
  'source_created': '2026-12-17T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Worldsmith',
  'slug': 'worldsmith',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'A procedural planet generator in the browser with WebGL2, offering 101 kinds of world to create '
           'and explore.',
  'description': 'A procedural planet generator in the browser with WebGL2, offering 101 kinds of world to '
                 'create and explore.\n'
                 '\n'
                 'A recent shader-heavy take on worldbuilding, updated in December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/ovidiuvio/worldsmith',
  'website': 'https://ovidiuvio.github.io/worldsmith/',
  'download': 'https://ovidiuvio.github.io/worldsmith/',
  'docs': 'https://github.com/ovidiuvio/worldsmith',
  'version': 'Rolling release',
  'release_date': '2026-12-22',
  'last_activity': '2026-12-22',
  'stars': 35,
  'forks': 6,
  'open_issues': 1,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['planets', 'shaders', 'webgl2'],
  'features': ['A recent shader-heavy take on worldbuilding, updated in December 2026.',
               'Focus: planets',
               'Focus: shaders',
               'Focus: webgl2'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 44,
  'source_created': '2026-12-12T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Procedural Art',
  'slug': 'procedural-art',
  'category': 'creative-experiments',
  'license': 'Apache-2.0',
  'short': 'Real mountains, glass and paintings made with code and real elevation data, with no image model '
           'involved.',
  'description': 'Real mountains, glass and paintings made with code and real elevation data, with no image '
                 'model involved.\n'
                 '\n'
                 'Built with Python, ray marching and SRTM terrain data.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/dogum/procedural-art',
  'website': 'https://dogum.github.io/procedural-art/',
  'download': 'https://github.com/dogum/procedural-art/releases/tag/v1.2.0',
  'docs': 'https://github.com/dogum/procedural-art',
  'version': 'v1.2.0',
  'release_date': '2026-09-26',
  'last_activity': '2026-12-04',
  'stars': 48,
  'forks': 5,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['ray tracing', 'terrain', 'generative art'],
  'features': ['Built with Python, ray marching and SRTM terrain data.',
               'Focus: ray tracing',
               'Focus: terrain',
               'Focus: generative art'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 45,
  'source_created': '2026-09-25T00:00:00Z',
  'release_url': 'https://github.com/dogum/procedural-art/releases/tag/v1.2.0',
  'release_tag': 'v1.2.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'OP-1 Field Study',
  'slug': 'op1-field',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'An interactive browser version of the OP-1 Field groovebox: play it, record to a four-track tape '
           'and build or play five featured tracks.',
  'description': 'An interactive browser version of the OP-1 Field groovebox: play it, record to a '
                 'four-track tape and build or play five featured tracks.\n'
                 '\n'
                 'A Web Audio and three.js device study updated in December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/mitchivin/te-op1-field',
  'website': 'https://mitchivin.github.io/te-op1-field/',
  'download': 'https://github.com/mitchivin/te-op1-field/releases/tag/deploy',
  'docs': 'https://github.com/mitchivin/te-op1-field',
  'version': 'deploy',
  'release_date': '2026-12-19',
  'last_activity': '2026-12-23',
  'stars': 10,
  'forks': 1,
  'open_issues': 5,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['synth', 'music', 'web audio'],
  'features': ['A Web Audio and three.js device study updated in December 2026.',
               'Focus: synth',
               'Focus: music',
               'Focus: web audio'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 46,
  'source_created': '2026-09-28T00:00:00Z',
  'release_url': 'https://github.com/mitchivin/te-op1-field/releases/tag/deploy',
  'release_tag': 'deploy',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'OP-XY Study',
  'slug': 'opxy',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'An interactive browser version of the OP-XY: explore its controls in 3D and build or play six '
           'featured tracks.',
  'description': 'An interactive browser version of the OP-XY: explore its controls in 3D and build or play '
                 'six featured tracks.\n'
                 '\n'
                 'Companion to the OP-1 Field study with a different workflow and sound.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/mitchivin/te-opxy',
  'website': 'https://mitchivin.github.io/te-opxy/',
  'download': 'https://github.com/mitchivin/te-opxy/releases/tag/deploy',
  'docs': 'https://github.com/mitchivin/te-opxy',
  'version': 'deploy',
  'release_date': '2026-12-19',
  'last_activity': '2026-12-23',
  'stars': 8,
  'forks': 3,
  'open_issues': 5,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['synth', '3d', 'music'],
  'features': ['Companion to the OP-1 Field study with a different workflow and sound.',
               'Focus: synth',
               'Focus: 3d',
               'Focus: music'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 47,
  'source_created': '2026-09-21T00:00:00Z',
  'release_url': 'https://github.com/mitchivin/te-opxy/releases/tag/deploy',
  'release_tag': 'deploy',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Yarn World',
  'slug': 'yarn-world',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'A knitted island you can play with in the browser: pull the thread to knit the world and pull '
           'the loose end to unravel it.',
  'description': 'A knitted island you can play with in the browser: pull the thread to knit the world and '
                 'pull the loose end to unravel it.\n'
                 '\n'
                 'A cozy three.js diorama built with shaders and no image textures.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/krisyangdev/yarn-world',
  'website': 'https://yarn.krisyang.dev/',
  'download': 'https://yarn.krisyang.dev/',
  'docs': 'https://github.com/krisyangdev/yarn-world',
  'version': 'Rolling release',
  'release_date': '2026-11-01',
  'last_activity': '2026-11-01',
  'stars': 13,
  'forks': 4,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['three.js', 'cozy', 'toy'],
  'features': ['A cozy three.js diorama built with shaders and no image textures.',
               'Focus: three.js',
               'Focus: cozy',
               'Focus: toy'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 48,
  'source_created': '2026-11-01T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Clyune Component Gallery',
  'slug': 'clyune-gallery',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'A gallery of 445 interactive web demos covering Three.js, Canvas, WebGL, physics, charts, GSAP '
           'and maths visualizations, with beginner-friendly notes in Chinese and English.',
  'description': 'A gallery of 445 interactive web demos covering Three.js, Canvas, WebGL, physics, charts, '
                 'GSAP and maths visualizations, with beginner-friendly notes in Chinese and English.\n'
                 '\n'
                 'A big inspiration shelf for front-end animation experiments.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/tianszpochika-cmd/clyune-component',
  'website': 'https://component.clyune.com/',
  'download': 'https://component.clyune.com/',
  'docs': 'https://github.com/tianszpochika-cmd/clyune-component',
  'version': 'Rolling release',
  'release_date': '2026-11-03',
  'last_activity': '2026-11-03',
  'stars': 12,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['demos', 'creative coding', 'bilingual'],
  'features': ['A big inspiration shelf for front-end animation experiments.',
               'Focus: demos',
               'Focus: creative coding',
               'Focus: bilingual'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 49,
  'source_created': '2026-10-31T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Globes',
  'slug': 'globes',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'Glass globes of water simulated live on the GPU with WebGPU and three.js.',
  'description': 'Glass globes of water simulated live on the GPU with WebGPU and three.js.\n'
                 '\n'
                 'A compact fluid-simulation demo from October 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/willwaltz/globes',
  'website': 'https://globes-nine.vercel.app/',
  'download': 'https://globes-nine.vercel.app/',
  'docs': 'https://github.com/willwaltz/globes',
  'version': 'Rolling release',
  'release_date': '2026-10-20',
  'last_activity': '2026-10-20',
  'stars': 77,
  'forks': 14,
  'open_issues': 1,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['webgpu', 'fluid sim', 'three.js'],
  'features': ['A compact fluid-simulation demo from October 2026.',
               'Focus: webgpu',
               'Focus: fluid sim',
               'Focus: three.js'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 50,
  'source_created': '2026-10-20T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Gitropolis',
  'slug': 'gitropolis',
  'category': 'creative-experiments',
  'license': 'MIT',
  'short': 'Turn a git repository into a pixel-art city that grows along its history.',
  'description': 'Turn a git repository into a pixel-art city that grows along its history.\n'
                 '\n'
                 'A recent visualization experiment that makes version history feel like a tiny metropolis.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Fengzdadi/gitropolis',
  'website': 'https://gitropolis.dev/',
  'download': 'https://gitropolis.dev/',
  'docs': 'https://github.com/Fengzdadi/gitropolis',
  'version': 'Rolling release',
  'release_date': '2026-12-23',
  'last_activity': '2026-12-23',
  'stars': 32,
  'forks': 2,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['git', 'pixel art', 'visualization'],
  'features': ['A recent visualization experiment that makes version history feel like a tiny metropolis.',
               'Focus: git',
               'Focus: pixel art',
               'Focus: visualization'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 51,
  'source_created': '2026-10-20T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'TensorFlow Playground',
  'slug': 'tensorflow-playground',
  'category': 'education',
  'license': 'Apache-2.0',
  'short': 'A tiny neural network you can train in the browser by adjusting features, layers and learning '
           'settings.',
  'description': 'A tiny neural network you can train in the browser by adjusting features, layers and '
                 'learning settings.\n'
                 '\n'
                 'A hands-on way to build intuition for machine learning without any local setup.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/tensorflow/playground',
  'website': 'https://playground.tensorflow.org/',
  'download': 'https://playground.tensorflow.org/',
  'docs': 'https://github.com/tensorflow/playground',
  'version': 'Rolling release',
  'release_date': '2022-06-06',
  'last_activity': '2022-06-06',
  'stars': 13149,
  'forks': 2775,
  'open_issues': 147,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['machine learning', 'visualization', 'browser'],
  'features': ['A hands-on way to build intuition for machine learning without any local setup.',
               'Focus: machine learning',
               'Focus: visualization',
               'Focus: browser'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'inactive',
  'days_ago': 0,
  'minutes_ago': 52,
  'source_created': '2016-04-04T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'LOOPY',
  'slug': 'loopy',
  'category': 'education',
  'license': 'CC0-1.0',
  'short': 'Draw a system of feedback loops and watch how the parts influence each other over time.',
  'description': 'Draw a system of feedback loops and watch how the parts influence each other over time.\n'
                 '\n'
                 'An experimental tool for modelling ideas - useful for thinking in systems instead of '
                 'straight lines.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/ncase/loopy',
  'website': 'https://ncase.me/loopy/',
  'download': 'https://ncase.me/loopy/',
  'docs': 'https://github.com/ncase/loopy',
  'version': 'Rolling release',
  'release_date': '2019-04-17',
  'last_activity': '2019-04-17',
  'stars': 1809,
  'forks': 254,
  'open_issues': 29,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['systems', 'simulation', 'creative'],
  'features': ['An experimental tool for modelling ideas - useful for thinking in systems instead of '
               'straight lines.',
               'Focus: systems',
               'Focus: simulation',
               'Focus: creative'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'inactive',
  'days_ago': 0,
  'minutes_ago': 53,
  'source_created': '2017-02-28T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Algorithm Visualizer',
  'slug': 'algorithm-visualizer',
  'category': 'education',
  'license': 'MIT',
  'short': 'An interactive platform for visualizing algorithms and data structures step by step from code.',
  'description': 'An interactive platform for visualizing algorithms and data structures step by step from '
                 'code.\n'
                 '\n'
                 'Turns data structures and algorithms practice into something visual and explorable.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/algorithm-visualizer/algorithm-visualizer',
  'website': 'https://algorithm-visualizer.org/',
  'download': 'https://algorithm-visualizer.org/',
  'docs': 'https://github.com/algorithm-visualizer/algorithm-visualizer',
  'version': 'Rolling release',
  'release_date': '2023-11-18',
  'last_activity': '2023-11-18',
  'stars': 49847,
  'forks': 7689,
  'open_issues': 82,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['dsa', 'visualization', 'learning'],
  'features': ['Turns data structures and algorithms practice into something visual and explorable.',
               'Focus: dsa',
               'Focus: visualization',
               'Focus: learning'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'inactive',
  'days_ago': 0,
  'minutes_ago': 54,
  'source_created': '2016-05-15T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'micrograd',
  'slug': 'micrograd',
  'category': 'education',
  'license': 'MIT',
  'short': "Andrej Karpathy's tiny scalar autograd engine and neural-network library with a PyTorch-like "
           'API.',
  'description': "Andrej Karpathy's tiny scalar autograd engine and neural-network library with a "
                 'PyTorch-like API.\n'
                 '\n'
                 'A compact read-through experiment that shows how backpropagation actually works under the '
                 'hood.\n'
                 '\n'
                 "This listing links only to the project's official repository. FreeVault never hosts or "
                 'runs applications.',
  'repo': 'https://github.com/karpathy/micrograd',
  'website': 'https://github.com/karpathy/micrograd',
  'download': 'https://github.com/karpathy/micrograd',
  'docs': 'https://github.com/karpathy/micrograd',
  'version': 'Rolling release',
  'release_date': '2026-08-03',
  'last_activity': '2026-08-03',
  'stars': 19514,
  'forks': 3106,
  'open_issues': 86,
  'platforms': ['Windows', 'macOS', 'Linux'],
  'types': ['Library or framework'],
  'tags': ['python', 'autograd', 'deep learning'],
  'features': ['A compact read-through experiment that shows how backpropagation actually works under the '
               'hood.',
               'Focus: python',
               'Focus: autograd',
               'Focus: deep learning'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Source-only project; there is no hosted web application.'],
  'install': 'Clone or download the official repository and follow its README to run the project locally.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 55,
  'source_created': '2020-04-13T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'PyQuest',
  'slug': 'pyquest',
  'category': 'education',
  'license': 'MIT',
  'short': 'A gamified, interactive Python course for beginners with 24 chapters, in-browser code execution '
           'via Pyodide, offline progress and an Android APK.',
  'description': 'A gamified, interactive Python course for beginners with 24 chapters, in-browser code '
                 'execution via Pyodide, offline progress and an Android APK.\n'
                 '\n'
                 'Gamified lessons plus in-browser code execution.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Tauseef666-ctrl/pyquest',
  'website': 'https://tauseef666-ctrl.github.io/pyquest/',
  'download': 'https://github.com/Tauseef666-ctrl/pyquest/releases/tag/v1.0.0',
  'docs': 'https://github.com/Tauseef666-ctrl/pyquest',
  'version': 'v1.0.0',
  'release_date': '2026-07-11',
  'last_activity': '2026-12-23',
  'stars': 2,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['python', 'pyodide', 'beginner'],
  'features': ['Gamified lessons plus in-browser code execution.',
               'Focus: python',
               'Focus: pyodide',
               'Focus: beginner'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 56,
  'source_created': '2026-07-11T00:00:00Z',
  'release_url': 'https://github.com/Tauseef666-ctrl/pyquest/releases/tag/v1.0.0',
  'release_tag': 'v1.0.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Apex',
  'slug': 'apex',
  'category': 'education',
  'license': 'MIT',
  'short': 'Interactive visualizations of how computers work, covering networking, cryptography, distributed '
           'systems, databases, algorithms and OS internals.',
  'description': 'Interactive visualizations of how computers work, covering networking, cryptography, '
                 'distributed systems, databases, algorithms and OS internals.\n'
                 '\n'
                 'Simulations are tested against RFCs, test vectors and invariants.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/penpalabs/apex',
  'website': 'https://apex.manishkhadka.info.np/',
  'download': 'https://apex.manishkhadka.info.np/',
  'docs': 'https://github.com/penpalabs/apex',
  'version': 'Rolling release',
  'release_date': '2026-12-05',
  'last_activity': '2026-12-05',
  'stars': 24,
  'forks': 1,
  'open_issues': 1,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['cs', 'networking', 'visualization'],
  'features': ['Simulations are tested against RFCs, test vectors and invariants.',
               'Focus: cs',
               'Focus: networking',
               'Focus: visualization'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 57,
  'source_created': '2026-06-23T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Machine Learning 101',
  'slug': 'machine-learning-101',
  'category': 'education',
  'license': 'MIT',
  'short': 'A browser-based machine learning learning platform for beginners, with hands-on experimentation '
           'and zero setup.',
  'description': 'A browser-based machine learning learning platform for beginners, with hands-on '
                 'experimentation and zero setup.\n'
                 '\n'
                 'Learn ML concepts through interactive visualizations.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/marvelefe/machinelearning101',
  'website': 'https://machinelearning101.com/',
  'download': 'https://machinelearning101.com/',
  'docs': 'https://github.com/marvelefe/machinelearning101',
  'version': 'Rolling release',
  'release_date': '2026-11-01',
  'last_activity': '2026-11-01',
  'stars': 9,
  'forks': 5,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['ml', 'beginner', 'visualization'],
  'features': ['Learn ML concepts through interactive visualizations.',
               'Focus: ml',
               'Focus: beginner',
               'Focus: visualization'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 58,
  'source_created': '2025-10-18T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Terminal Learning',
  'slug': 'terminal-learning',
  'category': 'education',
  'license': 'MIT',
  'short': 'A free, open-source platform for learning the terminal by doing, with lessons covering Linux, '
           'macOS and Windows and an English/French interface.',
  'description': 'A free, open-source platform for learning the terminal by doing, with lessons covering '
                 'Linux, macOS and Windows and an English/French interface.\n'
                 '\n'
                 'An interactive course updated in December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/thierryvm/TerminalLearning',
  'website': 'https://terminallearning.dev/',
  'download': 'https://github.com/thierryvm/TerminalLearning/releases/tag/archive%2Fthi-131-auth-mvp-wip',
  'docs': 'https://github.com/thierryvm/TerminalLearning',
  'version': 'archive/thi-131-auth-mvp-wip',
  'release_date': '2026-05-16',
  'last_activity': '2026-12-24',
  'stars': 13,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['terminal', 'cli', 'interactive'],
  'features': ['An interactive course updated in December 2026.',
               'Focus: terminal',
               'Focus: cli',
               'Focus: interactive'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 59,
  'source_created': '2026-03-30T00:00:00Z',
  'release_url': 'https://github.com/thierryvm/TerminalLearning/releases/tag/archive%2Fthi-131-auth-mvp-wip',
  'release_tag': 'archive/thi-131-auth-mvp-wip',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'KubeLearn',
  'slug': 'kubelearn',
  'category': 'education',
  'license': 'MIT',
  'short': 'An interactive explainer that plays out what a Kubernetes cluster does event by event, from '
           'packet to pod.',
  'description': 'An interactive explainer that plays out what a Kubernetes cluster does event by event, '
                 'from packet to pod.\n'
                 '\n'
                 'A recently launched deep dive into how Kubernetes works under the hood.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/joesabbagh1/kubelearn',
  'website': 'https://kubelearn.joesabbagh.com/',
  'download': 'https://kubelearn.joesabbagh.com/',
  'docs': 'https://github.com/joesabbagh1/kubelearn',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 53,
  'forks': 14,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['kubernetes', 'devops', 'explainer'],
  'features': ['A recently launched deep dive into how Kubernetes works under the hood.',
               'Focus: kubernetes',
               'Focus: devops',
               'Focus: explainer'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 60,
  'source_created': '2026-11-23T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Meadow Math',
  'slug': 'meadow-math',
  'category': 'education',
  'license': 'MIT',
  'short': 'A calm, wide place where maths exists naturally, with free Pre-K to Grade 5 maths activities and '
           'interactive games.',
  'description': 'A calm, wide place where maths exists naturally, with free Pre-K to Grade 5 maths '
                 'activities and interactive games.\n'
                 '\n'
                 'A gentle maths playground for younger learners.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/alsatianco/meadowmath',
  'website': 'https://math.alsatian.co/',
  'download': 'https://math.alsatian.co/',
  'docs': 'https://github.com/alsatianco/meadowmath',
  'version': 'Rolling release',
  'release_date': '2026-11-29',
  'last_activity': '2026-11-29',
  'stars': 3,
  'forks': 3,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['maths', 'kids', 'learning'],
  'features': ['A gentle maths playground for younger learners.',
               'Focus: maths',
               'Focus: kids',
               'Focus: learning'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 61,
  'source_created': '2025-12-26T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Computle',
  'slug': 'computle',
  'category': 'education',
  'license': 'Apache-2.0',
  'short': 'A Wordle-inspired interactive learning game for A-Level Computer Science students, with '
           'leaderboards and puzzle rounds.',
  'description': 'A Wordle-inspired interactive learning game for A-Level Computer Science students, with '
                 'leaderboards and puzzle rounds.\n'
                 '\n'
                 'Turns computer science revision into a daily puzzle.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/OliverDevsCode/Computle',
  'website': 'https://computle.vercel.app/',
  'download': 'https://github.com/OliverDevsCode/Computle/releases/tag/v3.0',
  'docs': 'https://github.com/OliverDevsCode/Computle',
  'version': 'v3.0',
  'release_date': '2025-03-30',
  'last_activity': '2026-10-17',
  'stars': 1,
  'forks': 1,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['computer science', 'wordle', 'revision'],
  'features': ['Turns computer science revision into a daily puzzle.',
               'Focus: computer science',
               'Focus: wordle',
               'Focus: revision'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 62,
  'source_created': '2025-02-10T00:00:00Z',
  'release_url': 'https://github.com/OliverDevsCode/Computle/releases/tag/v3.0',
  'release_tag': 'v3.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'antennaSim',
  'slug': 'antenna-sim',
  'category': 'education',
  'license': 'MIT',
  'short': 'An interactive electromagnetic field and antenna simulator with dipoles, loops, phased arrays, '
           'passive PEC elements and real-time field visualization.',
  'description': 'An interactive electromagnetic field and antenna simulator with dipoles, loops, phased '
                 'arrays, passive PEC elements and real-time field visualization.\n'
                 '\n'
                 'A physics teaching tool for exploring how antennas radiate.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/rotemTsafrir/antenna_sim',
  'website': 'https://www.antennasim.com/',
  'download': 'https://www.antennasim.com/',
  'docs': 'https://github.com/rotemTsafrir/antenna_sim',
  'version': 'Rolling release',
  'release_date': '2026-11-16',
  'last_activity': '2026-11-16',
  'stars': 22,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['antennas', 'physics', 'simulation'],
  'features': ['A physics teaching tool for exploring how antennas radiate.',
               'Focus: antennas',
               'Focus: physics',
               'Focus: simulation'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 63,
  'source_created': '2025-07-16T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Radioactive Decay Visualisation',
  'slug': 'radioactive-decay',
  'category': 'education',
  'license': 'MIT',
  'short': 'A simple simulation and visualization of radioactive decay, including decay chains and '
           'statistical distributions.',
  'description': 'A simple simulation and visualization of radioactive decay, including decay chains and '
                 'statistical distributions.\n'
                 '\n'
                 'A clear visual way to explore binomial and Poisson behaviour.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/FelixderAndere/Radioactive-Decay-Visualisation',
  'website': 'https://felixderandere.github.io/Radioactive-Decay-Visualisation/',
  'download': 'https://github.com/FelixderAndere/Radioactive-Decay-Visualisation/releases/tag/v1.1.0',
  'docs': 'https://github.com/FelixderAndere/Radioactive-Decay-Visualisation',
  'version': 'v1.1.0',
  'release_date': '2026-07-01',
  'last_activity': '2026-07-14',
  'stars': 4,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['physics', 'statistics', 'simulation'],
  'features': ['A clear visual way to explore binomial and Poisson behaviour.',
               'Focus: physics',
               'Focus: statistics',
               'Focus: simulation'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 64,
  'source_created': '2026-06-26T00:00:00Z',
  'release_url': 'https://github.com/FelixderAndere/Radioactive-Decay-Visualisation/releases/tag/v1.1.0',
  'release_tag': 'v1.1.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Percolation',
  'slug': 'percolation',
  'category': 'education',
  'license': 'MIT',
  'short': 'A site-percolation simulator presented as a forest fire model, exploring the critical threshold '
           'around 59.27%.',
  'description': 'A site-percolation simulator presented as a forest fire model, exploring the critical '
                 'threshold around 59.27%.\n'
                 '\n'
                 'A tiny single-page simulation for seeing percolation in action.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/607011/percosim',
  'website': 'https://607011.github.io/percosim/',
  'download': 'https://607011.github.io/percosim/',
  'docs': 'https://github.com/607011/percosim',
  'version': 'Rolling release',
  'release_date': '2026-07-10',
  'last_activity': '2026-07-10',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['percolation', 'simulation', 'probability'],
  'features': ['A tiny single-page simulation for seeing percolation in action.',
               'Focus: percolation',
               'Focus: simulation',
               'Focus: probability'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 65,
  'source_created': '2026-07-10T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Gravity Simulator',
  'slug': 'gravity-sim',
  'category': 'education',
  'license': 'MIT',
  'short': 'An interactive gravity simulator written in Vue.js and Rust.',
  'description': 'An interactive gravity simulator written in Vue.js and Rust.\n'
                 '\n'
                 'A compact sandbox for watching bodies pull on one another.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/dirckvdende/gravity-sim',
  'website': 'https://dirck.dev/gravity-sim/',
  'download': 'https://dirck.dev/gravity-sim/',
  'docs': 'https://github.com/dirckvdende/gravity-sim',
  'version': 'Rolling release',
  'release_date': '2026-02-07',
  'last_activity': '2026-02-07',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['gravity', 'physics', 'sandbox'],
  'features': ['A compact sandbox for watching bodies pull on one another.',
               'Focus: gravity',
               'Focus: physics',
               'Focus: sandbox'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 66,
  'source_created': '2025-11-15T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Spring Boot Request Flow',
  'slug': 'spring-request-flow',
  'category': 'education',
  'license': 'MIT',
  'short': 'Watch an HTTP request travel through a real Spring Boot app live in the browser, with zero '
           'dependencies.',
  'description': 'Watch an HTTP request travel through a real Spring Boot app live in the browser, with zero '
                 'dependencies.\n'
                 '\n'
                 'A focused visual walkthrough of the Spring request lifecycle.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/dev48v/spring-request-flow',
  'website': 'https://dev48v.github.io/spring-request-flow/',
  'download': 'https://dev48v.github.io/spring-request-flow/',
  'docs': 'https://github.com/dev48v/spring-request-flow',
  'version': 'Rolling release',
  'release_date': '2026-06-25',
  'last_activity': '2026-06-25',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['spring boot', 'java', 'visualization'],
  'features': ['A focused visual walkthrough of the Spring request lifecycle.',
               'Focus: spring boot',
               'Focus: java',
               'Focus: visualization'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'maintained',
  'days_ago': 0,
  'minutes_ago': 67,
  'source_created': '2026-06-25T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Inside a Superconducting Quantum Computer',
  'slug': 'quantum-computer',
  'category': 'education',
  'license': 'MIT',
  'short': 'An interactive 3D model of a superconducting quantum computer that you can take apart, from the '
           'equipment room down to a single Josephson junction.',
  'description': 'An interactive 3D model of a superconducting quantum computer that you can take apart, '
                 'from the equipment room down to a single Josephson junction.\n'
                 '\n'
                 'A detailed hardware explainer from September 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/saadbhattii/iascqc',
  'website': 'https://iascqc.pages.dev/',
  'download': 'https://iascqc.pages.dev/',
  'docs': 'https://github.com/saadbhattii/iascqc',
  'version': 'Rolling release',
  'release_date': '2026-10-16',
  'last_activity': '2026-10-16',
  'stars': 11,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['quantum', '3d', 'hardware'],
  'features': ['A detailed hardware explainer from September 2026.',
               'Focus: quantum',
               'Focus: 3d',
               'Focus: hardware'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 68,
  'source_created': '2026-09-30T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'OrbitLab',
  'slug': 'orbitlab',
  'category': 'education',
  'license': 'MIT',
  'short': 'Simulate orbital mechanics and N-body scenarios, benchmark energy drift and explore numerical '
           'integrators in a physics sandbox.',
  'description': 'Simulate orbital mechanics and N-body scenarios, benchmark energy drift and explore '
                 'numerical integrators in a physics sandbox.\n'
                 '\n'
                 'A reproducible sandbox for learning celestial mechanics and integration methods.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Stain-Patel/OrbitLab',
  'website': 'https://stain-patel.github.io/',
  'download': 'https://stain-patel.github.io/',
  'docs': 'https://github.com/Stain-Patel/OrbitLab',
  'version': 'Rolling release',
  'release_date': '2026-10-14',
  'last_activity': '2026-10-14',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['orbits', 'n-body', 'physics'],
  'features': ['A reproducible sandbox for learning celestial mechanics and integration methods.',
               'Focus: orbits',
               'Focus: n-body',
               'Focus: physics'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 69,
  'source_created': '2025-07-16T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'World of Electricity',
  'slug': 'world-of-electricity',
  'category': 'education',
  'license': 'MIT',
  'short': 'An interactive single-file web textbook on electricity and magnetism that you can click, drag '
           'and explore.',
  'description': 'An interactive single-file web textbook on electricity and magnetism that you can click, '
                 'drag and explore.\n'
                 '\n'
                 'A Chinese-language interactive reader covering everything from a single charge to a power '
                 'grid.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/Vcjm15/world-of-electricity',
  'website': 'https://vcjm15.github.io/world-of-electricity/',
  'download': 'https://vcjm15.github.io/world-of-electricity/',
  'docs': 'https://github.com/Vcjm15/world-of-electricity',
  'version': 'Rolling release',
  'release_date': '2026-10-09',
  'last_activity': '2026-10-09',
  'stars': 1,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['electromagnetism', 'textbook', 'chinese'],
  'features': ['A Chinese-language interactive reader covering everything from a single charge to a power '
               'grid.',
               'Focus: electromagnetism',
               'Focus: textbook',
               'Focus: chinese'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 70,
  'source_created': '2026-10-09T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Learn Math',
  'slug': 'learn-math',
  'category': 'education',
  'license': 'GPL-3.0-only',
  'short': 'A modern, fast and tactile mental maths training game with a focus on quick daily practice.',
  'description': 'A modern, fast and tactile mental maths training game with a focus on quick daily '
                 'practice.\n'
                 '\n'
                 'A small educational game for building arithmetic fluency.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/sidhant947/LearnMath',
  'website': 'https://learnmath.fossgames.online/',
  'download': 'https://github.com/sidhant947/LearnMath/releases/tag/V1.0.5',
  'docs': 'https://github.com/sidhant947/LearnMath',
  'version': 'V1.0.5',
  'release_date': '2026-10-27',
  'last_activity': '2026-10-27',
  'stars': 36,
  'forks': 3,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['maths', 'training', 'game'],
  'features': ['A small educational game for building arithmetic fluency.',
               'Focus: maths',
               'Focus: training',
               'Focus: game'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 71,
  'source_created': '2026-09-04T00:00:00Z',
  'release_url': 'https://github.com/sidhant947/LearnMath/releases/tag/V1.0.5',
  'release_tag': 'V1.0.5',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Jacquard Loom Simulator',
  'slug': 'jacquard-loom',
  'category': 'education',
  'license': 'Apache-2.0',
  'short': 'An interactive simulator of the Jacquard loom: punch the cards, turn the loom and watch the head '
           'choose every thread, with 2D and 3D mechanisms, lessons and games.',
  'description': 'An interactive simulator of the Jacquard loom: punch the cards, turn the loom and watch '
                 'the head choose every thread, with 2D and 3D mechanisms, lessons and games.\n'
                 '\n'
                 'A hands-on way to see the punched-card ideas behind modern computing.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/wixette/jacquard-loom-simulator',
  'website': 'https://wixette.github.io/jacquard-loom-simulator/',
  'download': 'https://github.com/wixette/jacquard-loom-simulator/releases/tag/v1.1.0',
  'docs': 'https://github.com/wixette/jacquard-loom-simulator',
  'version': 'v1.1.0',
  'release_date': '2026-10-28',
  'last_activity': '2026-10-28',
  'stars': 17,
  'forks': 1,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['history of computing', 'loom', 'simulation'],
  'features': ['A hands-on way to see the punched-card ideas behind modern computing.',
               'Focus: history of computing',
               'Focus: loom',
               'Focus: simulation'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 72,
  'source_created': '2026-10-26T00:00:00Z',
  'release_url': 'https://github.com/wixette/jacquard-loom-simulator/releases/tag/v1.1.0',
  'release_tag': 'v1.1.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Airbus A380-800 Cutaway',
  'slug': 'airbus-a380',
  'category': 'education',
  'license': 'MIT',
  'short': 'An interactive, true-3D Airbus A380 in one WebGL page with 795 parts, 555 seats, opening doors, '
           'retracting gear and every light, from the gate to 10,000 ft.',
  'description': 'An interactive, true-3D Airbus A380 in one WebGL page with 795 parts, 555 seats, opening '
                 'doors, retracting gear and every light, from the gate to 10,000 ft.\n'
                 '\n'
                 'A remarkably detailed browser model for aviation fans.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/entity/pla.ne',
  'website': 'https://air.pla.ne/',
  'download': 'https://air.pla.ne/',
  'docs': 'https://github.com/entity/pla.ne',
  'version': 'Rolling release',
  'release_date': '2026-10-12',
  'last_activity': '2026-10-12',
  'stars': 13,
  'forks': 0,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['aviation', '3d', 'webgl'],
  'features': ['A remarkably detailed browser model for aviation fans.',
               'Focus: aviation',
               'Focus: 3d',
               'Focus: webgl'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 73,
  'source_created': '2026-10-11T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'What makes it tick',
  'slug': 'whatmakesittick',
  'category': 'education',
  'license': 'MIT',
  'short': 'Interactive 3D explainers of how things work.',
  'description': 'Interactive 3D explainers of how things work.\n'
                 '\n'
                 'A growing collection of visual engineering explanations updated in December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/whatmakesittick/whatmakesittick.github.io',
  'website': 'https://whatmakesittick.github.io/',
  'download': 'https://whatmakesittick.github.io/',
  'docs': 'https://github.com/whatmakesittick/whatmakesittick.github.io',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 100,
  'forks': 4,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['explainers', '3d', 'engineering'],
  'features': ['A growing collection of visual engineering explanations updated in December 2026.',
               'Focus: explainers',
               'Focus: 3d',
               'Focus: engineering'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 74,
  'source_created': '2026-09-26T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Algorithm Zoo',
  'slug': 'algorithm-zoo',
  'category': 'education',
  'license': 'MIT',
  'short': 'An interactive 3D museum of classic algorithms and data structures, where every exhibit is a '
           'JSON file that anyone can add.',
  'description': 'An interactive 3D museum of classic algorithms and data structures, where every exhibit is '
                 'a JSON file that anyone can add.\n'
                 '\n'
                 'A visual way to browse algorithms and data structures.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/DhanushNehru/algorithm-zoo',
  'website': 'https://dhanushnehru.github.io/algorithm-zoo/',
  'download': 'https://dhanushnehru.github.io/algorithm-zoo/',
  'docs': 'https://github.com/DhanushNehru/algorithm-zoo',
  'version': 'Rolling release',
  'release_date': '2026-10-28',
  'last_activity': '2026-10-28',
  'stars': 11,
  'forks': 3,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['algorithms', 'data structures', 'museum'],
  'features': ['A visual way to browse algorithms and data structures.',
               'Focus: algorithms',
               'Focus: data structures',
               'Focus: museum'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 75,
  'source_created': '2026-09-10T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Scene',
  'slug': 'scene',
  'category': 'education',
  'license': 'MIT',
  'short': 'A handbook of film language with 158 filmmaking techniques, each explained with a simulation you '
           'can play, in English and Vietnamese.',
  'description': 'A handbook of film language with 158 filmmaking techniques, each explained with a '
                 'simulation you can play, in English and Vietnamese.\n'
                 '\n'
                 'Turns cinematography concepts into interactive 3D demonstrations.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/p10node/scene',
  'website': 'https://scene.p10node.org/',
  'download': 'https://github.com/p10node/scene/releases/tag/v1.1.0',
  'docs': 'https://github.com/p10node/scene',
  'version': 'v1.1.0',
  'release_date': '2026-12-06',
  'last_activity': '2026-12-13',
  'stars': 35,
  'forks': 2,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['film', 'cinematography', 'interactive'],
  'features': ['Turns cinematography concepts into interactive 3D demonstrations.',
               'Focus: film',
               'Focus: cinematography',
               'Focus: interactive'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 76,
  'source_created': '2026-12-05T00:00:00Z',
  'release_url': 'https://github.com/p10node/scene/releases/tag/v1.1.0',
  'release_tag': 'v1.1.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'airsup lab',
  'slug': 'airsup-lab',
  'category': 'education',
  'license': 'MIT',
  'short': 'Machines you can take apart in the browser, including a fusion reactor, Raptor 3 engine, '
           'Cybertruck, humanoid, black hole, fighter jet engine, F1 car and drone.',
  'description': 'Machines you can take apart in the browser, including a fusion reactor, Raptor 3 engine, '
                 'Cybertruck, humanoid, black hole, fighter jet engine, F1 car and drone.\n'
                 '\n'
                 'Procedural 3D models with real-time physics for curious engineers.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/AirsupHQ/airsup-lab',
  'website': 'https://www.airsup.ai/lab',
  'download': 'https://www.airsup.ai/lab',
  'docs': 'https://github.com/AirsupHQ/airsup-lab',
  'version': 'Rolling release',
  'release_date': '2026-09-28',
  'last_activity': '2026-09-28',
  'stars': 63,
  'forks': 15,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['engineering', '3d', 'physics'],
  'features': ['Procedural 3D models with real-time physics for curious engineers.',
               'Focus: engineering',
               'Focus: 3d',
               'Focus: physics'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 77,
  'source_created': '2026-09-28T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Silinx',
  'slug': 'silinx',
  'category': 'education',
  'license': 'AGPL-3.0-only',
  'short': 'A digital and embedded systems lab in the browser for designing, simulating and building for '
           'FPGAs and microcontrollers such as Arduino, ESP32, Pico, STM32 and micro:bit.',
  'description': 'A digital and embedded systems lab in the browser for designing, simulating and building '
                 'for FPGAs and microcontrollers such as Arduino, ESP32, Pico, STM32 and micro:bit.\n'
                 '\n'
                 'Covers HDL, schematics, FSMs, C, MicroPython and circuits with an open FPGA toolchain.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/pmnmalo/Silinx',
  'website': 'https://pmnmalo.github.io/Silinx/',
  'download': 'https://github.com/pmnmalo/Silinx/releases/tag/silinx-avr-gcc-v0.3.0',
  'docs': 'https://github.com/pmnmalo/Silinx',
  'version': 'silinx-avr-gcc-v0.3.0',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 73,
  'forks': 8,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['fpga', 'microcontrollers', 'electronics'],
  'features': ['Covers HDL, schematics, FSMs, C, MicroPython and circuits with an open FPGA toolchain.',
               'Focus: fpga',
               'Focus: microcontrollers',
               'Focus: electronics'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 78,
  'source_created': '2026-10-06T00:00:00Z',
  'release_url': 'https://github.com/pmnmalo/Silinx/releases/tag/silinx-avr-gcc-v0.3.0',
  'release_tag': 'silinx-avr-gcc-v0.3.0',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'Wirely',
  'slug': 'wirely',
  'category': 'education',
  'license': 'GPL-3.0-only',
  'short': 'Free, open-source circuit design and simulation: draw a circuit, press play and watch LEDs glow, '
           'motors spin, 555 timers run and logic chips respond.',
  'description': 'Free, open-source circuit design and simulation: draw a circuit, press play and watch LEDs '
                 'glow, motors spin, 555 timers run and logic chips respond.\n'
                 '\n'
                 'Includes op-amps and live graphs for classroom and workbench experimentation.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/wirely-app/wirely-app.github.io',
  'website': 'https://wirely-app.github.io/',
  'download': 'https://github.com/wirely-app/wirely-app.github.io/releases/tag/v1.5.4',
  'docs': 'https://github.com/wirely-app/wirely-app.github.io',
  'version': 'v1.5.4',
  'release_date': '2026-10-29',
  'last_activity': '2026-10-29',
  'stars': 50,
  'forks': 4,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['circuits', 'electronics', 'simulation'],
  'features': ['Includes op-amps and live graphs for classroom and workbench experimentation.',
               'Focus: circuits',
               'Focus: electronics',
               'Focus: simulation'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 79,
  'source_created': '2026-10-24T00:00:00Z',
  'release_url': 'https://github.com/wirely-app/wirely-app.github.io/releases/tag/v1.5.4',
  'release_tag': 'v1.5.4',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'},
 {'name': 'How the Internet Works',
  'slug': 'how-the-internet-works',
  'category': 'education',
  'license': 'AGPL-3.0-only',
  'short': 'An explorable, zoomable picture of how the internet works, from Wi-Fi to the fibre under the '
           'sea, today and in 1995.',
  'description': 'An explorable, zoomable picture of how the internet works, from Wi-Fi to the fibre under '
                 'the sea, today and in 1995.\n'
                 '\n'
                 'A visual explainer for networking concepts, updated in December 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/tkjaer/how-the-internet-works',
  'website': 'https://tkjaer.github.io/how-the-internet-works/',
  'download': 'https://github.com/tkjaer/how-the-internet-works/releases/tag/spikes%2Flook-and-feel-v1',
  'docs': 'https://github.com/tkjaer/how-the-internet-works',
  'version': 'spikes/look-and-feel-v1',
  'release_date': '2026-09-28',
  'last_activity': '2026-11-30',
  'stars': 8,
  'forks': 3,
  'open_issues': 0,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['networking', 'internet', 'explorable'],
  'features': ['A visual explainer for networking concepts, updated in December 2026.',
               'Focus: networking',
               'Focus: internet',
               'Focus: explorable'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 80,
  'source_created': '2026-09-27T00:00:00Z',
  'release_url': 'https://github.com/tkjaer/how-the-internet-works/releases/tag/spikes%2Flook-and-feel-v1',
  'release_tag': 'spikes/look-and-feel-v1',
  'verification_note': 'Curated listing reviewed by FreeVault before publication. License, official '
                       'repository, official website, and basic project health were checked.',
  'license_evidence': "SPDX license metadata from the project's public GitHub repository and the project's "
                      'official licensing information were reviewed by FreeVault. This check does not cover '
                      'every dependency, bundled asset, or hosted service.'}]

QUARANTINED_APPS = [{'name': 'Lights',
  'slug': 'lights',
  'category': 'creative-experiments',
  'license': 'CC-BY-4.0',
  'short': 'A dark field where forty points of light drift, bond, age and speak, rewarding patient '
           'attention.',
  'description': 'A dark field where forty points of light drift, bond, age and speak, rewarding patient '
                 'attention.\n'
                 '\n'
                 'An agent-based ambient artwork with sound and speech, released in August 2026.\n'
                 '\n'
                 "This listing links only to the project's official website and repository. FreeVault never "
                 'hosts or runs applications.',
  'repo': 'https://github.com/martonpaulo/lights',
  'website': 'https://lights.martonpaulo.com/',
  'download': 'https://lights.martonpaulo.com/',
  'docs': 'https://github.com/martonpaulo/lights',
  'version': 'Rolling release',
  'release_date': '2026-12-24',
  'last_activity': '2026-12-24',
  'stars': 1,
  'forks': 0,
  'open_issues': 1,
  'platforms': ['Web'],
  'types': ['Browser-based application'],
  'tags': ['artificial life', 'ambient', 'canvas'],
  'features': ['An agent-based ambient artwork with sound and speech, released in August 2026.',
               'Focus: artificial life',
               'Focus: ambient',
               'Focus: canvas'],
  'limitations': ["FreeVault has not independently audited this project's code, dependencies, or hosted "
                  'services.',
                  'Check the official project documentation for requirements and current limitations.',
                  'Runs in the browser and may depend on the hosted service staying online.'],
  'install': 'Open the official website in a modern browser. No installation is required.',
  'featured': False,
  'health': 'active',
  'days_ago': 0,
  'minutes_ago': 34,
  'source_created': '2026-08-26T00:00:00Z',
  'release_url': None,
  'release_tag': None,
  'verification_note': "Curated submission held in quarantine: CC-BY-4.0 is not on FreeVault's reviewed "
                       'OSI-approved allowlist. Retained for audit only and not published.',
  'license_evidence': "GitHub repository metadata reports CC-BY-4.0. FreeVault's deterministic allowlist "
                      'requires an OSI-approved license from its reviewed catalog, so this listing cannot be '
                      'published without manual policy review.'}]
