import type { Settings } from "@/types";

/**
 * Default experience content — every string here is editable
 * from the Admin Dashboard (Content section).
 */
export const defaultSettings: Settings = {
  content: {
    envelope: {
      message:
        "Every moment with you feels like a gift.\nToday, the whole world celebrates you… and so do I. 💌",
      signature: "Made with love, for you ❤️",
    },
    celebration: {
      title: "HAPPY BIRTHDAY",
      subtitle: "Today is all about you ✨",
    },
    letter: {
      body: `Happy Birthday ❤️

Today is your special day, and I just want to remind you how special you are.

I hope your life is always full of happiness, beautiful moments, success, and everything your heart wishes for.

You deserve all the beautiful things in this world.

And always remember... I will keep loving you until the very last day of my life. I promise that we will build our life together and stay by each other's side until the end. There isn't much longer until we finally reunite and begin our life together. I promise. ❤️`,
    },
    album: {
      description:
        "Little moments, gentle smiles, and every love I never want to forget.",
    },
    special: {
      messageAr:
        "أنا عارف أنك تستاهلي أكثر من هاد الشي كامل، ولكن راني حضرت ليك هاد الهدية ونتمنى من قلبي تعجبك ❤️ وكنوعدك إن شاء الله، كي تتحسن الظروف، راني نجيب ليك أغلى حاجة ونفرحك كيما تستاهلي. ❤️",
      cta: "Discover Your Special Gift",
    },
    gift: {
      announcement: "💎 DIAMONDS",
      subline: "Yes! I got you {n} Diamonds in Free Fire! ❤️",
    },
    final: {
      lead: "But wait... I still have one last thing to tell you ❤️",
      message: `Happy Birthday, Princess! ❤️

I hope this little surprise made your day as special as you are.`,
    },
  },
  colors: {
    bgFrom: "#FCECEF",
    bgTo: "#FFF5EE",
    envelope: "#F4A58C",
    envelopeDark: "#E8896F",
    seal: "#A92D42",
    ribbon: "#D94F55",
    gift: "#F7B6A5",
    gold: "#D9B875",
    accent: "#D94F55",
    text: "#4A2C2F",
  },
  music: {
    enabled: true,
    volume: 0.55,
    library: [],
    tracks: {},
    sfx: {},
  },
  album: {
    autoplay: false,
    autoplayDelay: 4.5,
  },
  gift: {
    diamonds: 1000,
  },
  effects: {
    animations: true,
  },
  stages: {
    envelope: true,
    celebration: true,
    letter: true,
    album: true,
    special: true,
    gift: true,
    diamonds: true,
    final: true,
  },
  photos: [
    {
      id: "memory-D",
      url: "/images/D.jpeg",
      caption: "Our very first time playing Duo together. ❤️",
      name: "D.jpeg",
    },
    {
      id: "memory-A",
      url: "/images/A.jpeg",
      caption: "The first thing that made us start talking to each other. ❤️",
      name: "A.jpeg",
    },
    {
      id: "memory-B",
      url: "/images/B.jpeg",
      caption:
        "The first time we went out together. You were scared, but I stayed by your side. ❤️",
      name: "B.jpeg",
    },
    {
      id: "memory-F",
      url: "/images/F.jpeg",
      caption:
        "This is where they cut off our connection, so we moved to YouTube until someone started liking all our comments. Hahaha! 😂",
      name: "F.jpeg",
    },
    {
      id: "memory-E",
      url: "/images/E.jpeg",
      caption:
        "This is where I gave you the Mag, and I was always following you around in the game. Hahaha! ❤️",
      name: "E.jpeg",
    },
    {
      id: "memory-C",
      url: "/images/C.jpeg",
      caption:
        "This is where I used to come and show you the moon, while you showed me how to adjust your aim. Hahaha! 🌙",
      name: "C.jpeg",
    },
    {
      id: "memory-G",
      url: "/images/G.jpeg",
      caption: "We'll stay together until death. ❤️",
      name: "G.jpeg",
    },
  ],
};
