/* ==========================================================================
   SocialVerse — Sample Content Dataset (Strictly Isolated from Real Accounts)
   10 persistent fictional Telugu sample profiles, 30 unique sample posts
   across 7 categories, and 5 simulated Practice Chat conversations.
   Every fictional record carries `isSample: true` and is NEVER stored in
   Supabase Auth or presented as a real registered user.
   ========================================================================== */

window.SVSeedData = (() => {
  const CATEGORIES = ['Technology', 'Travel', 'Food', 'Nature', 'Sports', 'Lifestyle', 'Photography'];

  function initialsAvatar(initials, c1, c2) {
    return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='${encodeURIComponent(c1)}'/%3E%3Cstop offset='100%25' stop-color='${encodeURIComponent(c2)}'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='128' height='128' rx='64' fill='url(%23g)'/%3E%3Ctext x='50%25' y='53%25' dominant-baseline='middle' text-anchor='middle' font-family='Plus Jakarta Sans,Inter,Arial,sans-serif' font-size='44' font-weight='800' fill='%23ffffff'%3E${encodeURIComponent(initials)}%3C/text%3E%3C/svg%3E`;
  }

  // 10 Persistent Fictional Telugu Sample Profiles
  const SAMPLE_CREATORS = [
    {
      id: 'sample_u_1',
      name: 'Sai Kiran',
      handle: 'saikiran.sample',
      avatar: 'assets/images/avatars/avatar-1.jpg',
      bio: 'Sample Profile • Full-stack developer from Hyderabad sharing coding setups & college projects.',
      location: 'Hyderabad, TS',
      verified: false,
      baseFollowers: 142,
      baseFollowing: 38,
      isSample: true
    },
    {
      id: 'sample_u_2',
      name: 'Karthik Varma',
      handle: 'karthikvarma.sample',
      avatar: 'assets/images/avatars/avatar-5.jpg',
      bio: 'Sample Profile • Night cityscapes, DSLR gear & Telugu festival photography.',
      location: 'Tirupati, AP',
      verified: false,
      baseFollowers: 218,
      baseFollowing: 45,
      isSample: true
    },
    {
      id: 'sample_u_3',
      name: 'Sravani Reddy',
      handle: 'sravanireddy.sample',
      avatar: 'assets/images/avatars/avatar-4.jpg',
      bio: 'Sample Profile • Exploring Araku Valley, Vijayawada ghats & serene coastal trails.',
      location: 'Vijayawada, AP',
      verified: false,
      baseFollowers: 315,
      baseFollowing: 61,
      isSample: true
    },
    {
      id: 'sample_u_4',
      name: 'Harsha Vardhan',
      handle: 'harshavardhan.sample',
      avatar: initialsAvatar('HV', '#5b21b6', '#a855f7'),
      bio: 'Sample Profile • AI/ML student, hackathon builder & clean workspace enthusiast.',
      location: 'Guntur, AP',
      verified: false,
      baseFollowers: 129,
      baseFollowing: 52,
      isSample: true
    },
    {
      id: 'sample_u_5',
      name: 'Anusha Reddy',
      handle: 'anushareddy.sample',
      avatar: 'assets/images/avatars/avatar-2.jpg',
      bio: 'Sample Profile • Slow mornings, reading shelves, home styling & Sunday brunches.',
      location: 'Hyderabad, TS',
      verified: false,
      baseFollowers: 184,
      baseFollowing: 49,
      isSample: true
    },
    {
      id: 'sample_u_6',
      name: 'Teja Kumar',
      handle: 'tejakumar.sample',
      avatar: 'assets/images/avatars/avatar-3.jpg',
      bio: 'Sample Profile • Hyderabadi biryani hunter, artisan pizza & filter coffee lover.',
      location: 'Hyderabad, TS',
      verified: false,
      baseFollowers: 263,
      baseFollowing: 74,
      isSample: true
    },
    {
      id: 'sample_u_7',
      name: 'Divya Sri',
      handle: 'divyasri.sample',
      avatar: 'assets/images/avatars/avatar-6.jpg',
      bio: 'Sample Profile • Sunrise yoga, track intervals & RK Beach morning runs.',
      location: 'Visakhapatnam, AP',
      verified: false,
      baseFollowers: 196,
      baseFollowing: 43,
      isSample: true
    },
    {
      id: 'sample_u_8',
      name: 'Arjun Reddy',
      handle: 'arjunreddy.sample',
      avatar: initialsAvatar('AR', '#1d4ed8', '#7c3aed'),
      bio: 'Sample Profile • Basketball weekends, road trips & outdoor adventure moments.',
      location: 'Warangal, TS',
      verified: false,
      baseFollowers: 158,
      baseFollowing: 39,
      isSample: true
    },
    {
      id: 'sample_u_9',
      name: 'Meghana Rao',
      handle: 'meghanarao.sample',
      avatar: 'assets/images/avatars/avatar-7.jpg',
      bio: 'Sample Profile • Festive lights, Telugu classic playlists & minimalist living.',
      location: 'Vijayawada, AP',
      verified: false,
      baseFollowers: 227,
      baseFollowing: 55,
      isSample: true
    },
    {
      id: 'sample_u_10',
      name: 'Nikhil Varma',
      handle: 'nikhilvarma.sample',
      avatar: initialsAvatar('NV', '#6d28d9', '#ec4899'),
      bio: 'Sample Profile • Everyday tech flatlays, camera lenses & street framing.',
      location: 'Kakinada, AP',
      verified: false,
      baseFollowers: 174,
      baseFollowing: 47,
      isSample: true
    }
  ];

  const creatorById = new Map(SAMPLE_CREATORS.map(c => [c.id, c]));
  const now = Date.now();
  const min = 60 * 1000;
  const hr = 60 * min;
  const day = 24 * hr;

  function sp(index, authorId, category, image, caption, hashtags, offsetMs, baseLikes = 0, comments = []) {
    const author = creatorById.get(authorId) || SAMPLE_CREATORS[0];
    return {
      id: `sample_p_${index}`,
      authorId: author.id,
      author,
      category,
      image,
      caption,
      hashtags,
      likes: baseLikes,
      likedByMe: false,
      bookmarkedByMe: false,
      comments: comments.map((c, ci) => {
        const cu = creatorById.get(c.userId) || SAMPLE_CREATORS[0];
        return {
          id: `sample_c_${index}_${ci}`,
          userId: cu.id,
          user: cu,
          text: c.text,
          createdAt: now - offsetMs + (ci + 1) * 8 * min
        };
      }),
      createdAt: now - offsetMs,
      isSample: true
    };
  }

  // 30 Unique Sample Posts across all 7 categories and all 10 sample profiles
  const SAMPLE_POSTS = [
    // TECHNOLOGY (5)
    sp(1, 'sample_u_4', 'Technology', 'assets/images/posts/college-hackathon.jpg',
      '24-hour college hackathon demo complete! Team anta kalisi debug chesi clean UI tho finish chesam 🚀💻',
      ['hackathon', 'telugutech', 'collegeproject', 'aiml'], 45 * min, 0,
      [{ userId: 'sample_u_1', text: 'Super work Harsha! Clean presentation.' }]),
    sp(2, 'sample_u_1', 'Technology', 'assets/images/posts/tech-coding-desk.jpg',
      'Late-night coding session — API integration and dark mode tokens ready. Clean modular code feels great!',
      ['webdev', 'coding', 'darkmode', 'frontend'], 3 * hr, 0,
      [{ userId: 'sample_u_4', text: 'Nice desk lighting setup!' }]),
    sp(3, 'sample_u_4', 'Technology', 'assets/images/posts/tech-bright-desk.jpg',
      'Morning workspace clean ga unte focus automatically peruguthundi. Today goal: finish our ML notebook.',
      ['desksetup', 'aiml', 'productivity', 'workspace'], 14 * hr, 0),
    sp(4, 'sample_u_10', 'Technology', 'assets/images/posts/tech-flatlay.jpg',
      'Tech fest travel kit ready: laptop, wireless headphones, power bank and notebook. All essentials in one bag.',
      ['gadgets', 'techfest', 'edc', 'studentlife'], 1 * day + 4 * hr, 0),
    sp(5, 'sample_u_2', 'Technology', 'assets/images/posts/tech-camera-gear.jpg',
      'Firmware updated, lenses cleaned and batteries charged before tomorrow’s creator meetup.',
      ['creator', 'techgear', 'hardware', 'setup'], 2 * day + 3 * hr, 0),

    // TRAVEL (5)
    sp(6, 'sample_u_2', 'Travel', 'assets/images/posts/hyd-charminar-night.jpg',
      'Charminar night lights eppudu chusina magic la untundi! హైదరాబాద్ రాత్రి అందం మాటల్లో చెప్పలేం ✨',
      ['hyderabad', 'charminar', 'telangana', 'travel'], 2 * hr, 0,
      [{ userId: 'sample_u_6', text: 'Irani chai + Osmania biscuit miss ayyava?' }]),
    sp(7, 'sample_u_3', 'Travel', 'assets/images/posts/araku-misty-hills.jpg',
      'Araku Valley morning mist & cool breeze 🌫️💚 Coffee plantations madhya drive chala peaceful ga undi.',
      ['araku', 'arakuvalley', 'andhrapradesh', 'travel'], 5 * hr, 0,
      [{ userId: 'sample_u_9', text: 'అరకు వ్యాలీ చలికి వేడి కాఫీ సూపర్!' }]),
    sp(8, 'sample_u_2', 'Travel', 'assets/images/posts/hyd-charminar-day.jpg',
      'Early morning walk around Old City Hyderabad before the rush begins. Clear sunlight and timeless arches.',
      ['hyderabad', 'oldcity', 'heritage', 'incredibleindia'], 12 * hr, 0),
    sp(9, 'sample_u_3', 'Travel', 'assets/images/posts/south-india-temple.jpg',
      'South Indian temple architecture at sunset — serene Vijayawada & coastal pilgrimage vibe 🙏🌅',
      ['vijayawada', 'temple', 'andhrapradesh', 'culture'], 18 * hr, 0),
    sp(10, 'sample_u_3', 'Travel', 'assets/images/posts/travel-mountain-lake.jpg',
      'Arrived right before sunrise to find the mountain lake still like glass. ప్రశాంతమైన ఉదయం 🌄',
      ['travel', 'mountains', 'lakeview', 'sunrise'], 3 * day + 2 * hr, 0),

    // FOOD (5)
    sp(11, 'sample_u_6', 'Food', 'assets/images/posts/food-hyd-biryani.jpg',
      'Sunday special Hyderabadi Dum Biryani ready! వేడి వేడి బిర్యానీ తింటే ఆ కిక్కే వేరు 🍛🔥',
      ['biryani', 'hyderabadi', 'foodie', 'telugufood'], 4 * hr, 0,
      [{ userId: 'sample_u_9', text: 'Photo chustene aakali vesthundi Teja!' }]),
    sp(12, 'sample_u_6', 'Food', 'assets/images/posts/food-margherita-pizza.jpg',
      'Friday night friends tho wood-fired Margherita pizza in Madhapur! Crispy crust & fresh basil combo.',
      ['pizza', 'margherita', 'hyderabadfood', 'weekend'], 1 * day + 1 * hr, 0),
    sp(13, 'sample_u_6', 'Food', 'assets/images/posts/food-latte-heart.jpg',
      'Found a cozy Jubilee Hills cafe pouring velvety microfoam and single-origin espresso with care ☕',
      ['coffee', 'latteart', 'hyderabadcafes', 'food'], 1 * day + 8 * hr, 0),
    sp(14, 'sample_u_5', 'Food', 'assets/images/posts/food-ramen-bowl.jpg',
      'Warm evening noodle bowl after a long rainy drive — rich broth, soft egg and scallions.',
      ['noodles', 'ramen', 'comfortfood', 'foodphotography'], 2 * day + 7 * hr, 0),
    sp(15, 'sample_u_5', 'Food', 'assets/images/posts/food-coffee-table.jpg',
      'Afternoon coffee catchup table with friends. Great brew turns any ordinary day into a highlight.',
      ['espresso', 'cafelife', 'coffee', 'friends'], 3 * day + 6 * hr, 0),

    // NATURE (4)
    sp(16, 'sample_u_3', 'Nature', 'assets/images/posts/nature-waterfall.jpg',
      'Katiki Waterfalls near Araku remember chesindi ee view! Water sound and cool green canyon air 💦🌿',
      ['nature', 'waterfall', 'araku', 'wilderness'], 9 * hr, 0),
    sp(17, 'sample_u_3', 'Nature', 'assets/images/posts/nature-forest.jpg',
      'Walking under tall pines where the air smells like rain and cedar. Eastern Ghats calm vibes 🌲',
      ['forest', 'naturelovers', 'greenery', 'calm'], 2 * day + 1 * hr, 0),
    sp(18, 'sample_u_7', 'Nature', 'assets/images/posts/nature-coast.jpg',
      'Golden hour along the shoreline — alalu, challani gaali, and wide open horizon.',
      ['beach', 'coast', 'goldenhour', 'nature'], 3 * day + 9 * hr, 0),
    sp(19, 'sample_u_8', 'Nature', 'assets/images/posts/travel-alpine-peaks.jpg',
      'High pass views after a steady climb. Jagged peaks and crisp sky remind us how vast nature is.',
      ['mountains', 'hiking', 'outdoors', 'nature'], 4 * day + 3 * hr, 0),

    // SPORTS (4)
    sp(20, 'sample_u_7', 'Sports', 'assets/images/posts/sports-yoga.jpg',
      'Suryodayam lo 20 minutes yoga & breathwork. రోజంతా ఉత్సాహంగా ఉండాలంటే morning routine best 🧘‍♀️',
      ['yoga', 'wellness', 'morningroutine', 'fitness'], 8 * hr, 0),
    sp(21, 'sample_u_7', 'Sports', 'assets/images/posts/sports-surfing.jpg',
      'Morning ocean waves energy next level lo untundi! Early beach session keeps the mind sharp 🌊',
      ['surfing', 'vizag', 'ocean', 'sports'], 1 * day + 6 * hr, 0),
    sp(22, 'sample_u_8', 'Sports', 'assets/images/posts/sports-basketball.jpg',
      'College ground lo evening pickup basketball match. Sharp passes and solid defense all game 🏀',
      ['basketball', 'hoops', 'sports', 'teamwork'], 2 * day + 9 * hr, 0),
    sp(23, 'sample_u_8', 'Sports', 'assets/images/posts/sports-running.jpg',
      'Track endurance intervals done. Consistency beats intensity every single season 🏃',
      ['running', 'athletics', 'training', 'sports'], 4 * day + 8 * hr, 0),

    // LIFESTYLE (4)
    sp(24, 'sample_u_9', 'Lifestyle', 'assets/images/posts/festival-diyas.jpg',
      'Festive lights & diyas around home! అందరికీ పండుగ శుభాకాంక్షలు 🪔✨ Deepavali & Sankranti warmth.',
      ['festivals', 'diwali', 'sankranti', 'teluguculture'], 6 * hr, 0,
      [{ userId: 'sample_u_3', text: 'Chala andanga alankarinchav Meghana!' }]),
    sp(25, 'sample_u_5', 'Lifestyle', 'assets/images/posts/lifestyle-shelf.jpg',
      'Reorganized the reading shelf with favorite design books, compact camera and warm speakers.',
      ['minimalism', 'interiors', 'books', 'lifestyle'], 1 * day + 3 * hr, 0),
    sp(26, 'sample_u_9', 'Lifestyle', 'assets/images/posts/lifestyle-vinyl.jpg',
      'Sunday afternoon old Telugu classics on vinyl. Warm analog sound eppatiki evergreen 🎵',
      ['vinyl', 'analog', 'music', 'slowliving'], 2 * day + 5 * hr, 0),
    sp(27, 'sample_u_5', 'Lifestyle', 'assets/images/posts/lifestyle-brunch.jpg',
      'Slow Sunday brunch: toasted sourdough, avocado, cracked pepper and quiet conversation.',
      ['brunch', 'sunday', 'lifestyle', 'healthy'], 4 * day + 1 * hr, 0),

    // PHOTOGRAPHY (3)
    sp(28, 'sample_u_10', 'Photography', 'assets/images/posts/photo-dslr-gear.jpg',
      'Ready for the weekend photo walk! Choosing between a crisp 35mm prime and a versatile zoom lens 📸',
      ['photography', 'dslr', 'cameralens', 'photowalk'], 7 * hr, 0,
      [{ userId: 'sample_u_2', text: '35mm prime always for street shots!' }]),
    sp(29, 'sample_u_2', 'Photography', 'assets/images/posts/travel-tokyo-tower.jpg',
      'Studying twilight color grading and city skyline balance — cool shadows paired with glowing highlights.',
      ['photography', 'nightphotography', 'cityscape', 'colorgrading'], 3 * day + 1 * hr, 0),
    sp(30, 'sample_u_10', 'Photography', 'assets/images/posts/travel-tokyo-street.jpg',
      'Urban street framing after dusk: leading lines, reflections and ambient neon light.',
      ['photography', 'streetphotography', 'composition', 'urban'], 5 * day + 2 * hr, 0)
  ];

  // 5 Simulated Practice Chat Conversations (Telugu & English / Tanglish)
  // Profiles: Sai Kiran, Karthik Varma, Sravani Reddy, Anusha Reddy, Harsha Vardhan
  const SAMPLE_PRACTICE_CHATS = [
    {
      id: 'practice_1',
      userId: 'sample_u_1',
      isPractice: true,
      unread: 1,
      messages: [
        { id: 'pm_1', from: 'them', text: 'Hey! SocialVerse కొత్త interface chala clean ga undi.', time: '10:15 AM' },
        { id: 'pm_2', from: 'them', text: 'Feel free to send a practice message here — idi simulated chat only!', time: '10:16 AM' }
      ]
    },
    {
      id: 'practice_2',
      userId: 'sample_u_2',
      isPractice: true,
      unread: 1,
      messages: [
        { id: 'pm_3', from: 'them', text: 'Hi! Charminar night photography walk ki ready aa? 📸', time: 'Yesterday' },
        { id: 'pm_4', from: 'them', text: 'హైదరాబాద్ రాత్రి లైట్స్ చాలా బాగా వస్తాయి! Reply to test this practice chat.', time: 'Yesterday' }
      ]
    },
    {
      id: 'practice_3',
      userId: 'sample_u_3',
      isPractice: true,
      unread: 1,
      messages: [
        { id: 'pm_5', from: 'them', text: 'నమస్కారం! అరకు వ్యాలీ ఫోటోలు చూశారా? Next weekend trip plan చేద్దామా?', time: 'Yesterday' },
        { id: 'pm_6', from: 'them', text: 'Type in English or Telugu to test practice messaging!', time: 'Yesterday' }
      ]
    },
    {
      id: 'practice_4',
      userId: 'sample_u_5',
      isPractice: true,
      unread: 0,
      messages: [
        { id: 'pm_7', from: 'them', text: 'Hey! Sunday brunch & books meetup ki ravacha? ☕📚', time: 'Mon' },
        { id: 'pm_8', from: 'them', text: 'This is a simulated practice conversation saved only for your account.', time: 'Mon' }
      ]
    },
    {
      id: 'practice_5',
      userId: 'sample_u_4',
      isPractice: true,
      unread: 0,
      messages: [
        { id: 'pm_9', from: 'them', text: 'Hi! Mana AI & ML college project slides update chesava?', time: 'Sun' },
        { id: 'pm_10', from: 'them', text: 'హ్యాకథాన్ డెమో చాలా బాగా జరిగింది 🚀', time: 'Sun' }
      ]
    }
  ];

  // Unsplash image attribution
  const ATTRIBUTIONS = [
    { file: 'posts/photo-dslr-gear.jpg', source: 'Unsplash', id: 'photo-1533801228229-1131499147d0', subject: 'DSLR camera bodies & lenses flatlay (CHUTTERSNAP)' },
    { file: 'posts/hyd-charminar-night.jpg', source: 'Unsplash', id: 'photo-1753068863517-a38273f2d7bd', subject: 'Charminar monument at night, Hyderabad' },
    { file: 'posts/hyd-charminar-day.jpg', source: 'Unsplash', id: 'photo-1787044050211-36f8c86fc8ec', subject: 'Charminar monument day view, Hyderabad' },
    { file: 'posts/food-hyd-biryani.jpg', source: 'Unsplash', id: 'photo-1631515243349-e0cb75fb8d3a', subject: 'Hyderabadi Chicken Biryani bowl (Mario Raj)' },
    { file: 'posts/festival-diyas.jpg', source: 'Unsplash', id: 'photo-1634401609694-f6ac6dd8474b', subject: 'Indian festival diyas & lights' },
    { file: 'posts/araku-misty-hills.jpg', source: 'Unsplash', id: 'photo-1669573895681-637346a39819', subject: 'Misty hills landscape (Araku Valley mood)' },
    { file: 'posts/south-india-temple.jpg', source: 'Unsplash', id: 'photo-1706249078173-b33e0b73775b', subject: 'South Indian temple sunset view' },
    { file: 'posts/college-hackathon.jpg', source: 'Unsplash', id: 'photo-1759884247144-53d52c31f859', subject: 'College coding team / hackathon collaboration' },
    { file: 'posts/tech-coding-desk.jpg', source: 'Unsplash', id: 'photo-1509966756634-9c23dd6e6815', subject: 'MacBook Pro coding desk setup (AltumCode)' },
    { file: 'posts/tech-bright-desk.jpg', source: 'Unsplash', id: 'photo-1621361365424-06f0e1eb5c49', subject: 'Bright minimalist laptop workspace (AltumCode)' },
    { file: 'posts/tech-flatlay.jpg', source: 'Unsplash', id: 'photo-1579206630023-fe8d0520ba2b', subject: 'Tech flatlay with headphones & camera (@lilartsy)' },
    { file: 'posts/tech-camera-gear.jpg', source: 'Unsplash', id: 'photo-1646760820822-590b87282813', subject: 'Camera gear & creative setup (@olenkasergienko)' },
    { file: 'posts/travel-mountain-lake.jpg', source: 'Unsplash', id: 'photo-1506744038136-46273834b3fb', subject: 'Serene mountain lake landscape' },
    { file: 'posts/travel-alpine-peaks.jpg', source: 'Unsplash', id: 'photo-1464822759023-fed622ff2c3b', subject: 'Scenic alpine peaks & valley' },
    { file: 'posts/travel-tokyo-tower.jpg', source: 'Unsplash', id: 'photo-1503899036084-c55cdd92da26', subject: 'Tokyo twilight skyline' },
    { file: 'posts/travel-tokyo-street.jpg', source: 'Unsplash', id: 'photo-1540959733332-eab4deabeeaf', subject: 'Modern city skyline at dusk' },
    { file: 'posts/food-latte-heart.jpg', source: 'Unsplash', id: 'photo-1553962311-62f2471b159d', subject: 'Latte art with heart design' },
    { file: 'posts/food-coffee-table.jpg', source: 'Unsplash', id: 'photo-1509042239860-f550ce710b93', subject: 'Coffee table pour-over' },
    { file: 'posts/food-ramen-bowl.jpg', source: 'Unsplash', id: 'photo-1519077204685-ed90d0cc05b7', subject: 'Bowl of ramen noodles' },
    { file: 'posts/food-margherita-pizza.jpg', source: 'Unsplash', id: 'photo-1604068549290-dea0e4a305ca', subject: 'Margherita pizza on wooden board' },
    { file: 'posts/nature-forest.jpg', source: 'Unsplash', id: 'photo-1655064377816-890ee36e7d0d', subject: 'Forest landscape' },
    { file: 'posts/nature-waterfall.jpg', source: 'Unsplash', id: 'photo-1508710285745-edc8137d6b5b', subject: 'Waterfall landscape' },
    { file: 'posts/nature-coast.jpg', source: 'Unsplash', id: 'photo-1507525428034-b723cf961d3e', subject: 'Coastal ocean shore' },
    { file: 'posts/sports-basketball.jpg', source: 'Unsplash', id: 'photo-1546519638-68e109498ffc', subject: 'Basketball on court' },
    { file: 'posts/sports-running.jpg', source: 'Unsplash', id: 'photo-1530549387789-4c1017266635', subject: 'Athletics & track sports' },
    { file: 'posts/sports-surfing.jpg', source: 'Unsplash', id: 'photo-1502680390469-be75c86b636f', subject: 'Surfing ocean wave' },
    { file: 'posts/sports-yoga.jpg', source: 'Unsplash', id: 'photo-1544367567-0f2fcb009e0b', subject: 'Sunrise yoga session' },
    { file: 'posts/lifestyle-shelf.jpg', source: 'Unsplash', id: 'photo-1752867494503-4d536bc665f1', subject: 'Minimalist shelf with camera & books' },
    { file: 'posts/lifestyle-vinyl.jpg', source: 'Unsplash', id: 'photo-1695088539892-38ff23816a7c', subject: 'Analog vinyl records' },
    { file: 'posts/lifestyle-brunch.jpg', source: 'Unsplash', id: 'photo-1544378828-5a7e2e02c2fd', subject: 'Avocado toast breakfast brunch' },
    { file: 'covers/cover-night-peaks.jpg', source: 'Unsplash', id: 'photo-1519681393784-d120267933ba', subject: 'Starry night mountain peaks cover' },
    { file: 'avatars/avatar-1.jpg', source: 'Unsplash', id: 'photo-1507003211169-0a1dd7228f2d', subject: 'Sample portrait — Sai Kiran' },
    { file: 'avatars/avatar-2.jpg', source: 'Unsplash', id: 'photo-1494790108377-be9c29b29330', subject: 'Sample portrait — Anusha Reddy' },
    { file: 'avatars/avatar-3.jpg', source: 'Unsplash', id: 'photo-1500648767791-00dcc994a43e', subject: 'Sample portrait — Teja Kumar' },
    { file: 'avatars/avatar-4.jpg', source: 'Unsplash', id: 'photo-1438761681033-6461ffad8d80', subject: 'Sample portrait — Sravani Reddy' },
    { file: 'avatars/avatar-5.jpg', source: 'Unsplash', id: 'photo-1539571696357-5a69c17a67c6', subject: 'Sample portrait — Karthik Varma' },
    { file: 'avatars/avatar-6.jpg', source: 'Unsplash', id: 'photo-1534528741775-53994a69daeb', subject: 'Sample portrait — Divya Sri' },
    { file: 'avatars/avatar-7.jpg', source: 'Unsplash', id: 'photo-1517841905240-472988babdf9', subject: 'Sample portrait — Meghana Rao' }
  ];

  return {
    CATEGORIES,
    SAMPLE_CREATORS,
    SAMPLE_POSTS,
    SAMPLE_PRACTICE_CHATS,
    ATTRIBUTIONS
  };
})();
