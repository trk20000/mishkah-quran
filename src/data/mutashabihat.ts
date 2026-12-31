import type { MutashabihItem } from '../types';

/**
 * Famous Quranic Mutashabihat (verbal similarities) curated for Hifz radar.
 * Helps memorizers distinguish subtle wording differences across surahs.
 */
export const MUTASHABIHAT_DATA: MutashabihItem[] = [
  {
    id: 'mut-1',
    phrase: 'وَإِذْ قُلْنَا لِلْمَلَائِكَةِ اسْجُدُوا لِآدَمَ',
    note: 'في البقرة: «إِلَّا إِبْلِيسَ أَبَىٰ وَاسْتَكْبَرَ»، وفي الكهف: «إِلَّا إِبْلِيسَ كَانَ مِنَ الْجِنِّ»، وفي طه: «إِلَّا إِبْلِيسَ أَبَىٰ».',
    occurrences: [
      { surahNumber: 2, surahName: 'البقرة', ayahNumberInSurah: 34, globalAyah: 41, snippet: 'إِلَّا إِبْلِيسَ أَبَىٰ وَاسْتَكْبَرَ وَكَانَ مِنَ الْكَافِرِينَ' },
      { surahNumber: 17, surahName: 'الإسراء', ayahNumberInSurah: 61, globalAyah: 2090, snippet: 'إِلَّا إِبْلِيسَ قَالَ أَأَسْجُدُ لِمَنْ خَلَقْتَ طِينًا' },
      { surahNumber: 18, surahName: 'الكهف', ayahNumberInSurah: 50, globalAyah: 2190, snippet: 'إِلَّا إِبْلِيسَ كَانَ مِنَ الْجِنِّ فَفَسَقَ عَنْ أَمْرِ رَبِّهِ' },
      { surahNumber: 20, surahName: 'طه', ayahNumberInSurah: 116, globalAyah: 2464, snippet: 'إِلَّا إِبْلِيسَ أَبَىٰ' },
    ],
  },
  {
    id: 'mut-2',
    phrase: 'وَإِذْ قَالَ إِبْرَاهِيمُ رَبِّ اجْعَلْ هَٰذَا بَلَدًا / الْبَلَدَ آمِنًا',
    note: 'في البقرة نكرة: «هَٰذَا بَلَدًا آمِنًا» (لأن مكة لم تكن بلداً بعد)، وفي إبراهيم معرفة: «هَٰذَا الْبَلَدَ آمِنًا» (بعد أن عُمرت).',
    occurrences: [
      { surahNumber: 2, surahName: 'البقرة', ayahNumberInSurah: 126, globalAyah: 133, snippet: 'رَبِّ اجْعَلْ هَٰذَا بَلَدًا آمِنًا وَارْزُقْ أَهْلَهُ مِنَ الثَّمَرَاتِ' },
      { surahNumber: 14, surahName: 'إبراهيم', ayahNumberInSurah: 35, globalAyah: 1785, snippet: 'رَبِّ اجْعَلْ هَٰذَا الْبَلَدَ آمِنًا وَاجْنُبْنِي وَبَنِيَّ أَن نَّعْبُدَ الْأَصْنَامَ' },
    ],
  },
  {
    id: 'mut-3',
    phrase: 'وَمَا أُهِلَّ بِهِ لِغَيْرِ اللَّهِ / لِغَيْرِ اللَّهِ بِهِ',
    note: 'في البقرة فقط تقدم «بِهِ» على «لِغَيْرِ اللَّهِ»، وفي سائر المواضع (المائدة، الأنعام، النحل) يتقدم «لِغَيْرِ اللَّهِ بِهِ».',
    occurrences: [
      { surahNumber: 2, surahName: 'البقرة', ayahNumberInSurah: 173, globalAyah: 180, snippet: 'وَمَا أُهِلَّ بِهِ لِغَيْرِ اللَّهِ' },
      { surahNumber: 5, surahName: 'المائدة', ayahNumberInSurah: 3, globalAyah: 672, snippet: 'وَمَا أُهِلَّ لِغَيْرِ اللَّهِ بِهِ' },
      { surahNumber: 6, surahName: 'الأنعام', ayahNumberInSurah: 145, globalAyah: 934, snippet: 'أَوْ فِسْقًا أُهِلَّ لِغَيْرِ اللَّهِ بِهِ' },
      { surahNumber: 16, surahName: 'النحل', ayahNumberInSurah: 115, globalAyah: 2016, snippet: 'وَمَا أُهِلَّ لِغَيْرِ اللَّهِ بِهِ' },
    ],
  },
  {
    id: 'mut-4',
    phrase: 'فَاسْتَبِقُوا الْخَيْرَاتِ',
    note: 'في البقرة: «أَيْنَ مَا تَكُونُوا يَأْتِ بِكُمُ اللَّهُ جَمِيعًا»، وفي المائدة: «إِلَى اللَّهِ مَرْجِعُكُمْ جَمِيعًا فَيُنَبِّئُكُم».',
    occurrences: [
      { surahNumber: 2, surahName: 'البقرة', ayahNumberInSurah: 148, globalAyah: 155, snippet: 'فَاسْتَبِقُوا الْخَيْرَاتِ ۚ أَيْنَ مَا تَكُونُوا يَأْتِ بِكُمُ اللَّهُ جَمِيعًا' },
      { surahNumber: 5, surahName: 'المائدة', ayahNumberInSurah: 48, globalAyah: 717, snippet: 'فَاسْتَبِقُوا الْخَيْرَاتِ ۚ إِلَى اللَّهِ مَرْجِعُكُمْ جَمِيعًا' },
    ],
  },
  {
    id: 'mut-5',
    phrase: 'ذَٰلِكَ بِأَنَّهُمْ قَالُوا لَن تَمَسَّنَا النَّارُ',
    note: 'في البقرة: «أَيَّامًا مَّعْدُودَةً»، وفي آل عمران: «أَيَّامًا مَّعْدُودَاتٍ». الضابط: البقرة مفردة (معدودة) وآل عمران جمع (معدودات).',
    occurrences: [
      { surahNumber: 2, surahName: 'البقرة', ayahNumberInSurah: 80, globalAyah: 87, snippet: 'وَقَالُوا لَن تَمَسَّنَا النَّارُ إِلَّا أَيَّامًا مَّعْدُودَةً' },
      { surahNumber: 3, surahName: 'آل عمران', ayahNumberInSurah: 24, globalAyah: 317, snippet: 'ذَٰلِكَ بِأَنَّهُمْ قَالُوا لَن تَمَسَّنَا النَّارُ إِلَّا أَيَّامًا مَّعْدُودَاتٍ' },
    ],
  },
  {
    id: 'mut-6',
    phrase: 'وَلَا تَقْتُلُوا أَوْلَادَكُم مِّنْ إِمْلَاقٍ / خَشْيَةَ إِمْلَاقٍ',
    note: 'في الأنعام: «مِّنْ إِمْلَاقٍ نَّحْنُ نَرْزُقُكُمْ وَإِيَّاهُمْ» (الفقر واقع)، وفي الإسراء: «خَشْيَةَ إِمْلَاقٍ نَّحْنُ نَرْزُقُهُمْ وَإِيَّاكُمْ» (الخوف من الفقر فبُدئ بالأولاد).',
    occurrences: [
      { surahNumber: 6, surahName: 'الأنعام', ayahNumberInSurah: 151, globalAyah: 940, snippet: 'وَلَا تَقْتُلُوا أَوْلَادَكُم مِّنْ إِمْلَاقٍ ۖ نَّحْنُ نَرْزُقُكُمْ وَإِيَّاهُمْ' },
      { surahNumber: 17, surahName: 'الإسراء', ayahNumberInSurah: 31, globalAyah: 2060, snippet: 'وَلَا تَقْتُلُوا أَوْلَادَكُمْ خَشْيَةَ إِمْلَاقٍ ۖ نَّحْنُ نَرْزُقُهُمْ وَإِيَّاكُمْ' },
    ],
  },
  {
    id: 'mut-7',
    phrase: 'وَاتَّقُوا يَوْمًا لَّا تَجْزِي نَفْسٌ عَن نَّفْسٍ شَيْئًا',
    note: 'في البقرة آية 48 بُدئ بالشفاعة «وَلَا يُقْبَلُ مِنْهَا شَفَاعَةٌ وَلَا يُؤْخَذُ مِنْهَا عَدْلٌ»، وفي آية 123 بُدئ بالعدل «وَلَا يُقْبَلُ مِنْهَا عَدْلٌ وَلَا تَنفَعُهَا شَفَاعَةٌ».',
    occurrences: [
      { surahNumber: 2, surahName: 'البقرة', ayahNumberInSurah: 48, globalAyah: 55, snippet: 'وَلَا يُقْبَلُ مِنْهَا شَفَاعَةٌ وَلَا يُؤْخَذُ مِنْهَا عَدْلٌ' },
      { surahNumber: 2, surahName: 'البقرة', ayahNumberInSurah: 123, globalAyah: 130, snippet: 'وَلَا يُقْبَلُ مِنْهَا عَدْلٌ وَلَا تَنفَعُهَا شَفَاعَةٌ' },
    ],
  },
  {
    id: 'mut-8',
    phrase: 'تَجْرِي مِن تَحْتِهَا الْأَنْهَارُ / تَجْرِي تَحْتَهَا الْأَنْهَارُ',
    note: 'في سورة التوبة آية 100 فقط جاءت «تَجْرِي تَحْتَهَا الْأَنْهَارُ» بدون (مِن)، بينما في سائر المصحف جاءت «تَجْرِي مِن تَحْتِهَا الْأَنْهَارُ».',
    occurrences: [
      { surahNumber: 9, surahName: 'التوبة', ayahNumberInSurah: 100, globalAyah: 1335, snippet: 'وَأَعَدَّ لَهُمْ جَنَّاتٍ تَجْرِي تَحْتَهَا الْأَنْهَارُ خَالِدِينَ فِيهَا أَبَدًا' },
      { surahNumber: 9, surahName: 'التوبة', ayahNumberInSurah: 89, globalAyah: 1324, snippet: 'أَعَدَّ اللَّهُ لَهُمْ جَنَّاتٍ تَجْرِي مِن تَحْتِهَا الْأَنْهَارُ خَالِدِينَ فِيهَا' },
    ],
  },
];

export function findMutashabihatForAyah(globalAyah: number): MutashabihItem[] {
  return MUTASHABIHAT_DATA.filter((item) =>
    item.occurrences.some((occ) => occ.globalAyah === globalAyah)
  );
}
