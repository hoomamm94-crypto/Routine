/**
 * Built-in food list. Fiber values are APPROXIMATE grams of dietary fiber per
 * 100 g of the food as eaten (cooked where noted), rounded from USDA
 * FoodData Central reference values. Real foods vary by variety and preparation.
 */
export type FoodCategory = 'vegetable' | 'fruit' | 'grain' | 'legume' | 'seed';

export interface Food {
  id: string;
  en: string;
  ar: string;
  category: FoodCategory;
  /** Counts toward the vegetable target. */
  isVegetable: boolean;
  fiberPer100g: number;
  servingG: number;
  servingEn: string;
  servingAr: string;
}

const veg = (id: string, en: string, ar: string, fiberPer100g: number, servingG = 80,
  servingEn = '1 portion (80 g)', servingAr = 'حصة واحدة (80 غ)'): Food =>
  ({ id, en, ar, category: 'vegetable', isVegetable: true, fiberPer100g, servingG, servingEn, servingAr });

export const FOODS: Food[] = [
  // Vegetables (count toward vegetables AND fiber)
  veg('broccoli', 'Broccoli (cooked)', 'بروكلي (مطبوخ)', 3.3),
  veg('carrot', 'Carrot (raw)', 'جزر (نيء)', 2.8, 80, '1 medium carrot (80 g)', 'جزرة متوسطة (80 غ)'),
  veg('spinach', 'Spinach (cooked)', 'سبانخ (مطبوخة)', 2.4),
  veg('green-beans', 'Green beans (cooked)', 'فاصوليا خضراء (مطبوخة)', 3.2),
  veg('peas', 'Green peas (cooked)', 'بازلاء (مطبوخة)', 5.5),
  veg('cauliflower', 'Cauliflower (cooked)', 'قرنبيط (مطبوخ)', 2.3),
  veg('cabbage', 'Cabbage (raw)', 'ملفوف (نيء)', 2.5),
  veg('brussels', 'Brussels sprouts (cooked)', 'كرنب بروكسل (مطبوخ)', 2.6),
  veg('okra', 'Okra (cooked)', 'بامية (مطبوخة)', 2.5),
  veg('eggplant', 'Eggplant (cooked)', 'باذنجان (مطبوخ)', 2.5),
  veg('zucchini', 'Zucchini (cooked)', 'كوسا (مطبوخة)', 1.0),
  veg('sweet-potato', 'Sweet potato (baked)', 'بطاطا حلوة (مشوية)', 3.3, 130, '1 medium (130 g)', 'حبة متوسطة (130 غ)'),
  veg('beetroot', 'Beetroot (cooked)', 'شمندر (مطبوخ)', 2.0),
  veg('bell-pepper', 'Bell pepper (raw)', 'فلفل حلو (نيء)', 2.1),
  veg('tomato', 'Tomato (raw)', 'طماطم (نيئة)', 1.2, 120, '1 medium (120 g)', 'حبة متوسطة (120 غ)'),
  veg('cucumber', 'Cucumber (raw)', 'خيار (نيء)', 0.5, 100, '1 small (100 g)', 'حبة صغيرة (100 غ)'),
  veg('lettuce', 'Lettuce / salad leaves', 'خس / أوراق سلطة', 1.8, 50, '1 bowl (50 g)', 'صحن (50 غ)'),
  veg('mixed-salad', 'Mixed salad', 'سلطة مشكلة', 1.6, 150, '1 bowl (150 g)', 'صحن (150 غ)'),
  veg('parsley', 'Parsley / tabbouleh greens', 'بقدونس / خضار التبولة', 3.3, 40, '1 handful (40 g)', 'حفنة (40 غ)'),
  veg('kale', 'Kale (raw)', 'كرنب أجعد (نيء)', 3.6, 40, '1 cup chopped (40 g)', 'كوب مفروم (40 غ)'),
  veg('onion', 'Onion', 'بصل', 1.7),
  veg('mushroom', 'Mushrooms', 'فطر', 1.0),
  veg('pumpkin', 'Pumpkin (cooked)', 'يقطين (مطبوخ)', 1.1),

  // Fruits
  { id: 'apple', en: 'Apple (with skin)', ar: 'تفاح (بالقشر)', category: 'fruit', isVegetable: false, fiberPer100g: 2.4, servingG: 180, servingEn: '1 medium (180 g)', servingAr: 'حبة متوسطة (180 غ)' },
  { id: 'pear', en: 'Pear (with skin)', ar: 'إجاص (بالقشر)', category: 'fruit', isVegetable: false, fiberPer100g: 3.1, servingG: 180, servingEn: '1 medium (180 g)', servingAr: 'حبة متوسطة (180 غ)' },
  { id: 'kiwi', en: 'Kiwi', ar: 'كيوي', category: 'fruit', isVegetable: false, fiberPer100g: 3.0, servingG: 75, servingEn: '1 kiwi (75 g)', servingAr: 'حبة كيوي (75 غ)' },
  { id: 'prunes', en: 'Prunes (dried plums)', ar: 'برقوق مجفف', category: 'fruit', isVegetable: false, fiberPer100g: 7.1, servingG: 40, servingEn: '4–5 prunes (40 g)', servingAr: '4–5 حبات (40 غ)' },
  { id: 'dates', en: 'Dates', ar: 'تمر', category: 'fruit', isVegetable: false, fiberPer100g: 7.0, servingG: 48, servingEn: '3 dates (48 g)', servingAr: '3 تمرات (48 غ)' },
  { id: 'figs-dried', en: 'Dried figs', ar: 'تين مجفف', category: 'fruit', isVegetable: false, fiberPer100g: 9.8, servingG: 40, servingEn: '2 figs (40 g)', servingAr: 'حبتان (40 غ)' },
  { id: 'banana', en: 'Banana', ar: 'موز', category: 'fruit', isVegetable: false, fiberPer100g: 2.6, servingG: 118, servingEn: '1 medium (118 g)', servingAr: 'حبة متوسطة (118 غ)' },
  { id: 'orange', en: 'Orange', ar: 'برتقال', category: 'fruit', isVegetable: false, fiberPer100g: 2.4, servingG: 130, servingEn: '1 medium (130 g)', servingAr: 'حبة متوسطة (130 غ)' },
  { id: 'raspberries', en: 'Raspberries', ar: 'توت العليق', category: 'fruit', isVegetable: false, fiberPer100g: 6.5, servingG: 120, servingEn: '1 cup (120 g)', servingAr: 'كوب (120 غ)' },
  { id: 'avocado', en: 'Avocado', ar: 'أفوكادو', category: 'fruit', isVegetable: false, fiberPer100g: 6.7, servingG: 70, servingEn: '½ avocado (70 g)', servingAr: 'نصف حبة (70 غ)' },

  // Grains
  { id: 'oats', en: 'Oats (dry)', ar: 'شوفان (جاف)', category: 'grain', isVegetable: false, fiberPer100g: 10.1, servingG: 40, servingEn: '½ cup dry (40 g)', servingAr: 'نصف كوب جاف (40 غ)' },
  { id: 'wholewheat-bread', en: 'Whole-wheat bread', ar: 'خبز القمح الكامل', category: 'grain', isVegetable: false, fiberPer100g: 6.0, servingG: 35, servingEn: '1 slice (35 g)', servingAr: 'شريحة (35 غ)' },
  { id: 'brown-bread-pita', en: 'Whole-wheat pita', ar: 'خبز عربي أسمر', category: 'grain', isVegetable: false, fiberPer100g: 7.4, servingG: 64, servingEn: '1 pita (64 g)', servingAr: 'رغيف (64 غ)' },
  { id: 'brown-rice', en: 'Brown rice (cooked)', ar: 'أرز بني (مطبوخ)', category: 'grain', isVegetable: false, fiberPer100g: 1.6, servingG: 150, servingEn: '1 cup (150 g)', servingAr: 'كوب (150 غ)' },
  { id: 'bulgur', en: 'Bulgur (cooked)', ar: 'برغل (مطبوخ)', category: 'grain', isVegetable: false, fiberPer100g: 4.5, servingG: 150, servingEn: '1 cup (150 g)', servingAr: 'كوب (150 غ)' },
  { id: 'freekeh', en: 'Freekeh (cooked)', ar: 'فريكة (مطبوخة)', category: 'grain', isVegetable: false, fiberPer100g: 4.0, servingG: 150, servingEn: '1 cup (150 g)', servingAr: 'كوب (150 غ)' },
  { id: 'wholewheat-pasta', en: 'Whole-wheat pasta (cooked)', ar: 'معكرونة قمح كامل (مطبوخة)', category: 'grain', isVegetable: false, fiberPer100g: 3.9, servingG: 140, servingEn: '1 cup (140 g)', servingAr: 'كوب (140 غ)' },
  { id: 'barley', en: 'Barley (cooked)', ar: 'شعير (مطبوخ)', category: 'grain', isVegetable: false, fiberPer100g: 3.8, servingG: 150, servingEn: '1 cup (150 g)', servingAr: 'كوب (150 غ)' },
  { id: 'quinoa', en: 'Quinoa (cooked)', ar: 'كينوا (مطبوخة)', category: 'grain', isVegetable: false, fiberPer100g: 2.8, servingG: 185, servingEn: '1 cup (185 g)', servingAr: 'كوب (185 غ)' },
  { id: 'popcorn', en: 'Popcorn (air-popped)', ar: 'فشار (بدون زيت)', category: 'grain', isVegetable: false, fiberPer100g: 14.5, servingG: 24, servingEn: '3 cups (24 g)', servingAr: '3 أكواب (24 غ)' },

  // Legumes
  { id: 'lentils', en: 'Lentils (cooked)', ar: 'عدس (مطبوخ)', category: 'legume', isVegetable: false, fiberPer100g: 7.9, servingG: 100, servingEn: '½ cup (100 g)', servingAr: 'نصف كوب (100 غ)' },
  { id: 'chickpeas', en: 'Chickpeas (cooked)', ar: 'حمص (مطبوخ)', category: 'legume', isVegetable: false, fiberPer100g: 7.6, servingG: 82, servingEn: '½ cup (82 g)', servingAr: 'نصف كوب (82 غ)' },
  { id: 'hummus', en: 'Hummus', ar: 'حمص بالطحينة', category: 'legume', isVegetable: false, fiberPer100g: 6.0, servingG: 60, servingEn: '4 tbsp (60 g)', servingAr: '4 ملاعق كبيرة (60 غ)' },
  { id: 'black-beans', en: 'Black beans (cooked)', ar: 'فاصوليا سوداء (مطبوخة)', category: 'legume', isVegetable: false, fiberPer100g: 8.7, servingG: 86, servingEn: '½ cup (86 g)', servingAr: 'نصف كوب (86 غ)' },
  { id: 'kidney-beans', en: 'Kidney beans (cooked)', ar: 'فاصوليا حمراء (مطبوخة)', category: 'legume', isVegetable: false, fiberPer100g: 6.4, servingG: 89, servingEn: '½ cup (89 g)', servingAr: 'نصف كوب (89 غ)' },
  { id: 'fava-beans', en: 'Fava beans / ful (cooked)', ar: 'فول مدمس (مطبوخ)', category: 'legume', isVegetable: false, fiberPer100g: 5.4, servingG: 128, servingEn: '½ cup (128 g)', servingAr: 'نصف كوب (128 غ)' },

  // Seeds & nuts
  { id: 'chia', en: 'Chia seeds', ar: 'بذور الشيا', category: 'seed', isVegetable: false, fiberPer100g: 34.4, servingG: 12, servingEn: '1 tbsp (12 g)', servingAr: 'ملعقة كبيرة (12 غ)' },
  { id: 'flaxseed', en: 'Flaxseed (ground)', ar: 'بذور الكتان (مطحونة)', category: 'seed', isVegetable: false, fiberPer100g: 27.3, servingG: 7, servingEn: '1 tbsp (7 g)', servingAr: 'ملعقة كبيرة (7 غ)' },
  { id: 'almonds', en: 'Almonds', ar: 'لوز', category: 'seed', isVegetable: false, fiberPer100g: 12.5, servingG: 28, servingEn: '1 handful (28 g)', servingAr: 'حفنة (28 غ)' },
  { id: 'psyllium', en: 'Psyllium husk', ar: 'قشور السيليوم', category: 'seed', isVegetable: false, fiberPer100g: 80, servingG: 5, servingEn: '1 tsp (5 g)', servingAr: 'ملعقة صغيرة (5 غ)' },
];

const BY_ID = new Map(FOODS.map((f) => [f.id, f]));

export function findFood(id: string | null | undefined): Food | undefined {
  return id ? BY_ID.get(id) : undefined;
}
