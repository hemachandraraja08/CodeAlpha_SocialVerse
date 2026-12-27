'use strict';

const bcrypt = require('bcryptjs');

const DEFAULT_HR_AVATAR = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%235b21b6'/%3E%3Cstop offset='50%25' stop-color='%237c3aed'/%3E%3Cstop offset='100%25' stop-color='%23a855f7'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='128' height='128' rx='64' fill='url(%23g)'/%3E%3Ctext x='50%25' y='53%25' dominant-baseline='middle' text-anchor='middle' font-family='Plus Jakarta Sans,Inter,Segoe UI,Arial,sans-serif' font-size='48' font-weight='800' letter-spacing='-1' fill='%23ffffff'%3EHR%3C/text%3E%3C/svg%3E";

const CATEGORIES = ['Technology', 'Travel', 'Food', 'Nature', 'Sports', 'Lifestyle'];

// Temporary in-memory Telugu demo store (replaced by Supabase PostgreSQL later).
// Passwords are NEVER stored in plaintext — every seeded user gets a bcrypt hash.
function createStore() {
  const now = Date.now();
  const min = 60 * 1000;
  const hr = 60 * min;
  const day = 24 * hr;

  // Ephemeral demo password hash generated at runtime only (no hardcoded plaintext password)
  const lockedSeedHash = bcrypt.hashSync(`seed-${Math.random().toString(36)}-${now}`, 10);

  const users = [
    {
      id: 'u_maya',
      name: 'P. Hema Chandra Raja',
      handle: 'hemachandraraja08',
      email: 'hemachandraraja08@socialverse.demo',
      passwordHash: lockedSeedHash,
      avatar: DEFAULT_HR_AVATAR,
      cover: 'assets/images/covers/cover-night-peaks.jpg',
      bio: 'B.Tech CSE (AI & ML) Student | Developer | Technology Enthusiast',
      location: '',
      website: '',
      verified: true,
      isPrivate: true, // Default private profile
      interests: ['Technology', 'Travel', 'Food'],
      createdAt: now - 90 * day
    },
    {
      id: 'u_arjun',
      name: 'Sai Kiran',
      handle: 'saikiran_dev',
      email: 'saikiran@socialverse.demo',
      passwordHash: lockedSeedHash,
      avatar: 'assets/images/avatars/avatar-1.jpg',
      cover: 'assets/images/covers/cover-night-peaks.jpg',
      bio: 'Full-stack dev from Hyderabad. Coding, cricket weekends & filter coffee ☕💻',
      location: 'Hyderabad, TS',
      website: 'saikiran.dev',
      verified: true,
      isPrivate: true,
      interests: ['Technology', 'Sports'],
      createdAt: now - 80 * day
    },
    {
      id: 'u_elena',
      name: 'Sravani Reddy',
      handle: 'sravani_travels',
      email: 'sravani@socialverse.demo',
      passwordHash: lockedSeedHash,
      avatar: 'assets/images/avatars/avatar-4.jpg',
      cover: 'assets/images/covers/cover-night-peaks.jpg',
      bio: 'Weekend traveler exploring Araku Valley, Vijayawada ghats & South Indian temples 🌄',
      location: 'Vijayawada, AP',
      website: 'sravaniroams.in',
      verified: true,
      isPrivate: false,
      interests: ['Travel', 'Nature'],
      createdAt: now - 75 * day
    },
    {
      id: 'u_marcus',
      name: 'Ravi Teja',
      handle: 'raviteja_foodie',
      email: 'raviteja@socialverse.demo',
      passwordHash: lockedSeedHash,
      avatar: 'assets/images/avatars/avatar-3.jpg',
      cover: 'assets/images/covers/cover-night-peaks.jpg',
      bio: 'Hyderabadi biryani lover & cafe explorer. Manchi food unte ekkadikaina vellipotha! 🍛',
      location: 'Hyderabad, TS',
      website: 'ravifooddiary.in',
      verified: false,
      isPrivate: false,
      interests: ['Food', 'Lifestyle'],
      createdAt: now - 70 * day
    },
    {
      id: 'u_zoya',
      name: 'Kavya Rao',
      handle: 'kavya_fits',
      email: 'kavya@socialverse.demo',
      passwordHash: lockedSeedHash,
      avatar: 'assets/images/avatars/avatar-6.jpg',
      cover: 'assets/images/covers/cover-night-peaks.jpg',
      bio: 'Morning runner, yoga enthusiast & sunset chaser at RK Beach, Vizag 🏃‍♀️🌊',
      location: 'Visakhapatnam, AP',
      website: 'kavyamoves.in',
      verified: false,
      isPrivate: true,
      interests: ['Sports', 'Nature'],
      createdAt: now - 65 * day
    },
    {
      id: 'u_daniel',
      name: 'Akhil Varma',
      handle: 'akhil_clicks',
      email: 'akhil@socialverse.demo',
      passwordHash: lockedSeedHash,
      avatar: 'assets/images/avatars/avatar-5.jpg',
      cover: 'assets/images/covers/cover-night-peaks.jpg',
      bio: 'Street & festival photographer. Capturing Telugu culture, night cityscapes & camera gear 📸',
      location: 'Tirupati, AP',
      website: 'akhilvarma.photo',
      verified: true,
      isPrivate: false,
      interests: ['Technology', 'Travel', 'Lifestyle'],
      createdAt: now - 60 * day
    },
    {
      id: 'u_claire',
      name: 'Meghana Devi',
      handle: 'meghana_vibes',
      email: 'meghana@socialverse.demo',
      passwordHash: lockedSeedHash,
      avatar: 'assets/images/avatars/avatar-7.jpg',
      cover: 'assets/images/covers/cover-night-peaks.jpg',
      bio: 'Books, Telugu playlists, festive rangoli & calm Sunday mornings ✨📚',
      location: 'Vijayawada, AP',
      website: 'meghanavibes.in',
      verified: false,
      isPrivate: true,
      interests: ['Lifestyle', 'Food', 'Nature'],
      createdAt: now - 55 * day
    },
    {
      id: 'u_harsha',
      name: 'Harsha Vardhan',
      handle: 'harsha_codes',
      email: 'harsha@socialverse.demo',
      passwordHash: lockedSeedHash,
      avatar: 'assets/images/avatars/avatar-2.jpg',
      cover: 'assets/images/covers/cover-night-peaks.jpg',
      bio: 'AI/ML student & hackathon builder. Coffee, late-night debugging & open source 🚀',
      location: 'Guntur, AP',
      website: 'harshacodes.in',
      verified: false,
      isPrivate: true,
      interests: ['Technology', 'Travel'],
      createdAt: now - 50 * day
    }
  ];

  // Accepted/pending follow relationships
  const follows = [
    { followerId: 'u_maya', followingId: 'u_arjun', status: 'accepted', createdAt: now - 20 * day },
    { followerId: 'u_maya', followingId: 'u_elena', status: 'accepted', createdAt: now - 18 * day },
    { followerId: 'u_maya', followingId: 'u_marcus', status: 'accepted', createdAt: now - 15 * day },
    { followerId: 'u_maya', followingId: 'u_daniel', status: 'accepted', createdAt: now - 12 * day },
    { followerId: 'u_arjun', followingId: 'u_maya', status: 'accepted', createdAt: now - 19 * day },
    { followerId: 'u_elena', followingId: 'u_maya', status: 'accepted', createdAt: now - 17 * day },
    { followerId: 'u_claire', followingId: 'u_maya', status: 'accepted', createdAt: now - 2 * hr },
    { followerId: 'u_zoya', followingId: 'u_maya', status: 'accepted', createdAt: now - 1 * day }
  ];

  const posts = [
    {
      id: 'p_1',
      authorId: 'u_maya',
      category: 'Technology',
      image: 'assets/images/posts/college-hackathon.jpg',
      caption: '24-hour college hackathon demo complete! Deepika, Anusha and mana team night anta debug chesam. Final output chala baga vachindi 🚀💻',
      hashtags: ['hackathon', 'telugutech', 'collegeproject', 'aiml'],
      likeUserIds: ['u_arjun', 'u_elena', 'u_harsha'],
      bookmarkUserIds: ['u_maya'],
      createdAt: now - 35 * min,
      comments: [
        { id: 'c_1', userId: 'u_arjun', text: 'Mass work bro! UI kuda super clean ga undi.', createdAt: now - 22 * min },
        { id: 'c_2', userId: 'u_harsha', text: 'అభినందనలు రాజా! Next demo ఎప్పుడు?', createdAt: now - 12 * min }
      ]
    },
    {
      id: 'p_2',
      authorId: 'u_daniel',
      category: 'Travel',
      image: 'assets/images/posts/hyd-charminar-night.jpg',
      caption: 'Charminar night lights eppudu chusina magic la untundi! హైదరాబాద్ రాత్రి అందం మాటల్లో చెప్పలేం. Old City vibe forever ✨',
      hashtags: ['hyderabad', 'charminar', 'telangana', 'nightphotography'],
      likeUserIds: ['u_maya', 'u_marcus'],
      bookmarkUserIds: ['u_maya'],
      createdAt: now - 1.5 * hr,
      comments: [
        { id: 'c_3', userId: 'u_marcus', text: 'Irani chai + Osmania biscuit miss ayyava bro?', createdAt: now - 65 * min }
      ]
    },
    {
      id: 'p_3',
      authorId: 'u_marcus',
      category: 'Food',
      image: 'assets/images/posts/food-hyd-biryani.jpg',
      caption: 'Sunday special Hyderabadi Dum Biryani ready! వేడి వేడి బిర్యానీ తింటే ఆ కిక్కే వేరు 🍛🔥',
      hashtags: ['biryani', 'hyderabadi', 'foodie', 'telugufood'],
      likeUserIds: ['u_maya', 'u_claire'],
      bookmarkUserIds: ['u_maya'],
      createdAt: now - 3 * hr,
      comments: [
        { id: 'c_4', userId: 'u_claire', text: 'Photo chustene aakali vesthundi Ravi! Parcel pampinchu.', createdAt: now - 2 * hr }
      ]
    },
    {
      id: 'p_4',
      authorId: 'u_elena',
      category: 'Travel',
      image: 'assets/images/posts/araku-misty-hills.jpg',
      caption: 'Araku Valley morning mist & cool breeze 🌫️💚 Coffee plantations madhya drive cheyadam chala peaceful ga undi.',
      hashtags: ['araku', 'arakuvalley', 'andhrapradesh', 'travel'],
      likeUserIds: ['u_maya', 'u_daniel'],
      bookmarkUserIds: ['u_maya'],
      createdAt: now - 5 * hr,
      comments: [
        { id: 'c_5', userId: 'u_maya', text: 'అరకు వ్యాలీ చలికి వేడి కాఫీ సూపర్ కాంబినేషన్!', createdAt: now - 4 * hr }
      ]
    },
    {
      id: 'p_5',
      authorId: 'u_claire',
      category: 'Lifestyle',
      image: 'assets/images/posts/festival-diyas.jpg',
      caption: 'Festive lights & diyas around the home! అందరికీ పండుగ శుభాకాంక్షలు 🪔✨ Deepavali & Sankranti vibes bring everyone together.',
      hashtags: ['festivals', 'diwali', 'sankranti', 'teluguculture'],
      likeUserIds: ['u_elena'],
      bookmarkUserIds: [],
      createdAt: now - 7 * hr,
      comments: [
        { id: 'c_6', userId: 'u_elena', text: 'Chala andanga alankarinchav Meghana! ✨', createdAt: now - 6 * hr }
      ]
    },
    {
      id: 'p_6',
      authorId: 'u_arjun',
      category: 'Technology',
      image: 'assets/images/posts/tech-coding-desk.jpg',
      caption: 'Late-night coding session — API integration and dark mode tokens ready. Mana project almost complete ayipoindi!',
      hashtags: ['webdev', 'coding', 'darkmode', 'telugutech'],
      likeUserIds: ['u_maya'],
      bookmarkUserIds: [],
      createdAt: now - 10 * hr,
      comments: []
    },
    {
      id: 'p_7',
      authorId: 'u_daniel',
      category: 'Travel',
      image: 'assets/images/posts/hyd-charminar-day.jpg',
      caption: 'Morning walk around Charminar before the traffic starts. Day light architecture details clear ga kanipistunnayi!',
      hashtags: ['hyderabad', 'oldcity', 'heritage', 'travel'],
      likeUserIds: [],
      bookmarkUserIds: [],
      createdAt: now - 13 * hr,
      comments: []
    },
    {
      id: 'p_8',
      authorId: 'u_elena',
      category: 'Travel',
      image: 'assets/images/posts/south-india-temple.jpg',
      caption: 'Vijayawada Kanaka Durga & South Indian temple architecture eppudu divine energy isthundi 🙏🌅 Peaceful evening darshan.',
      hashtags: ['vijayawada', 'temple', 'andhrapradesh', 'travel'],
      likeUserIds: [],
      bookmarkUserIds: [],
      createdAt: now - 16 * hr,
      comments: []
    }
  ];

  const stories = [
    { id: 's_1', userId: 'u_maya', image: 'assets/images/posts/college-hackathon.jpg', caption: 'Hackathon project demo ready 🚀', seenBy: [], createdAt: now - 18 * min },
    { id: 's_2', userId: 'u_daniel', image: 'assets/images/posts/hyd-charminar-night.jpg', caption: 'Charminar night lights ✨', seenBy: [], createdAt: now - 1 * hr },
    { id: 's_3', userId: 'u_marcus', image: 'assets/images/posts/food-hyd-biryani.jpg', caption: 'Sunday biryani mood 🍛', seenBy: [], createdAt: now - 2 * hr },
    { id: 's_4', userId: 'u_elena', image: 'assets/images/posts/araku-misty-hills.jpg', caption: 'Araku morning mist 🌫️', seenBy: [], createdAt: now - 3 * hr },
    { id: 's_5', userId: 'u_claire', image: 'assets/images/posts/festival-diyas.jpg', caption: 'పండుగ దీపాల వెలుగు 🪔', seenBy: [], createdAt: now - 4 * hr },
    { id: 's_6', userId: 'u_arjun', image: 'assets/images/posts/tech-coding-desk.jpg', caption: 'Late night code push 💻', seenBy: [], createdAt: now - 6 * hr }
  ];

  const conversations = [
    {
      id: 'conv_1',
      participants: ['u_maya', 'u_arjun'],
      initiatorId: 'u_arjun',
      status: 'accepted',
      messages: [
        { id: 'm_1', senderId: 'u_arjun', text: 'Hey Hema! SocialVerse కొత్త Telugu update test chesava?', image: null, readBy: ['u_arjun'], createdAt: now - 30 * min },
        { id: 'm_2', senderId: 'u_maya', text: 'Avunu Sai Kiran! Tanglish & Telugu script rendu super smooth ga render avtunnayi.', image: null, readBy: ['u_maya', 'u_arjun'], createdAt: now - 28 * min },
        { id: 'm_3', senderId: 'u_arjun', text: 'Mass design bro! Dark obsidian + violet combination chala premium ga undi.', image: null, readBy: ['u_arjun'], createdAt: now - 26 * min },
        { id: 'm_4', senderId: 'u_arjun', text: 'Evening cafe lo kaluddam, college hackathon project slides discuss cheddam.', image: null, readBy: ['u_arjun'], createdAt: now - 25 * min }
      ]
    },
    {
      id: 'conv_2',
      participants: ['u_maya', 'u_elena'],
      initiatorId: 'u_maya',
      status: 'accepted',
      messages: [
        { id: 'm_5', senderId: 'u_maya', text: 'హాయ్ శ్రావణి! నీ అరకు వ్యాలీ ఫోటోలు చాలా బాగున్నాయి 🌄', image: null, readBy: ['u_maya', 'u_elena'], createdAt: now - 1 * day },
        { id: 'm_6', senderId: 'u_elena', text: 'థాంక్స్ హేమ! ఉదయం 5 గంటలకు వెళ్ళాం, ఆ మంచు వాతావరణం అసలు మర్చిపోలేం.', image: null, readBy: ['u_elena'], createdAt: now - 20 * hr },
        { id: 'm_7', senderId: 'u_elena', text: 'Next weekend విజయవాడ లేదా అరకు ట్రిప్ ప్లాన్ చేద్దామా?', image: null, readBy: ['u_elena'], createdAt: now - 2 * hr }
      ]
    },
    {
      id: 'conv_3',
      participants: ['u_maya', 'u_marcus'],
      initiatorId: 'u_marcus',
      status: 'accepted',
      messages: [
        { id: 'm_8', senderId: 'u_marcus', text: 'Bro, Saturday Hyderabadi biryani ki veldam ready aa?', image: null, readBy: ['u_marcus', 'u_maya'], createdAt: now - 2 * day },
        { id: 'm_9', senderId: 'u_maya', text: 'Pakka Ravi! Harsha and Akhil ni kuda piluddam.', image: null, readBy: ['u_maya', 'u_marcus'], createdAt: now - 2 * day + 5 * min }
      ]
    },
    {
      id: 'conv_4',
      participants: ['u_maya', 'u_harsha'],
      initiatorId: 'u_harsha',
      status: 'pending', // Requires explicit consent before chatting
      messages: [
        { id: 'm_10', senderId: 'u_harsha', text: 'Hi Hema! Mee AI & ML mini project GitHub repo link share chestava? Learn cheyali.', image: null, readBy: ['u_harsha'], createdAt: now - 3 * day }
      ]
    }
  ];

  const notifications = [
    { id: 'n_1', recipientId: 'u_maya', actorId: 'u_elena', type: 'like', postId: 'p_1', text: 'liked your college hackathon post', read: false, createdAt: now - 12 * min },
    { id: 'n_2', recipientId: 'u_maya', actorId: 'u_arjun', type: 'comment', postId: 'p_1', text: 'commented: "Mass work bro! UI kuda super clean ga undi."', read: false, createdAt: now - 22 * min },
    { id: 'n_3', recipientId: 'u_maya', actorId: 'u_claire', type: 'follow', postId: null, text: 'started following you', read: false, createdAt: now - 2 * hr },
    { id: 'n_4', recipientId: 'u_maya', actorId: 'u_harsha', type: 'message_request', postId: null, text: 'sent you a message request', read: false, createdAt: now - 3 * day },
    { id: 'n_5', recipientId: 'u_maya', actorId: 'u_zoya', type: 'follow', postId: null, text: 'started following you', read: true, createdAt: now - 1 * day }
  ];

  const blocks = []; // { blockerId, blockedId, createdAt }
  const reports = []; // { id, reporterId, targetUserId, reason, details, createdAt }
  const revokedTokens = new Set(); // Logout revocation list (use Redis/Supabase in prod)

  return {
    CATEGORIES,
    users,
    follows,
    posts,
    stories,
    conversations,
    notifications,
    blocks,
    reports,
    revokedTokens
  };
}

const store = createStore();

module.exports = { store, CATEGORIES, DEFAULT_HR_AVATAR };
