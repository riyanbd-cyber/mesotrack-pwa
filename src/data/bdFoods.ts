export type FoodCategory = "Protein" | "Carb" | "Fat" | "Fruit" | "Vegetable" | "Other";

export type BdFoodItem = {
  id: string;
  name: string;
  category: FoodCategory;
  basis: "raw" | "cooked" | "piece";
  kcalPer100: number;
  pPer100: number;
  cPer100: number;
  fPer100: number;
  defaultGrams: number;
};

export const BD_FOOD_DB: BdFoodItem[] = [
  { id: "chicken-breast", name: "Chicken breast (boneless, skinless)", category: "Protein", basis: "raw", kcalPer100: 120, pPer100: 23, cPer100: 0, fPer100: 2.6, defaultGrams: 180 },
  { id: "rui-fish", name: "Rui fish", category: "Protein", basis: "raw", kcalPer100: 112, pPer100: 19, cPer100: 0, fPer100: 3.5, defaultGrams: 180 },
  { id: "tilapia-fish", name: "Tilapia fish", category: "Protein", basis: "raw", kcalPer100: 105, pPer100: 20, cPer100: 0, fPer100: 2.2, defaultGrams: 180 },
  { id: "katla-fish", name: "Katla fish", category: "Protein", basis: "raw", kcalPer100: 118, pPer100: 18.5, cPer100: 0, fPer100: 4.2, defaultGrams: 180 },
  { id: "pangash-fish", name: "Pangash fish", category: "Protein", basis: "raw", kcalPer100: 145, pPer100: 16.5, cPer100: 0, fPer100: 8.5, defaultGrams: 160 },
  { id: "pabda-fish", name: "Pabda fish", category: "Protein", basis: "raw", kcalPer100: 115, pPer100: 17, cPer100: 0, fPer100: 4.8, defaultGrams: 180 },
  { id: "lean-beef", name: "Lean beef", category: "Protein", basis: "raw", kcalPer100: 150, pPer100: 22, cPer100: 0, fPer100: 6.5, defaultGrams: 150 },
  { id: "whole-egg", name: "Whole eggs", category: "Protein", basis: "cooked", kcalPer100: 143, pPer100: 12.6, cPer100: 0.7, fPer100: 9.5, defaultGrams: 150 },
  { id: "egg-white", name: "Egg whites", category: "Protein", basis: "cooked", kcalPer100: 52, pPer100: 10.9, cPer100: 0.7, fPer100: 0.2, defaultGrams: 120 },
  { id: "low-fat-milk", name: "Low-fat / toned milk", category: "Protein", basis: "raw", kcalPer100: 46, pPer100: 3.4, cPer100: 4.8, fPer100: 1.5, defaultGrams: 250 },
  { id: "plain-doi", name: "Unsweetened curd / doi", category: "Protein", basis: "raw", kcalPer100: 61, pPer100: 3.5, cPer100: 4.7, fPer100: 3.3, defaultGrams: 150 },
  { id: "thick-dal", name: "Thick dal (masoor/moong)", category: "Protein", basis: "cooked", kcalPer100: 116, pPer100: 9, cPer100: 20, fPer100: 0.4, defaultGrams: 150 },
  { id: "chola-boot", name: "Chola / boot (boiled)", category: "Protein", basis: "cooked", kcalPer100: 164, pPer100: 8.9, cPer100: 27.4, fPer100: 2.6, defaultGrams: 100 },
  { id: "white-rice", name: "White rice (cooked)", category: "Carb", basis: "cooked", kcalPer100: 130, pPer100: 2.7, cPer100: 28, fPer100: 0.3, defaultGrams: 220 },
  { id: "oats", name: "Oats (dry)", category: "Carb", basis: "raw", kcalPer100: 380, pPer100: 13, cPer100: 67, fPer100: 7, defaultGrams: 60 },
  { id: "atta-roti", name: "Atta roti / chapati", category: "Carb", basis: "cooked", kcalPer100: 297, pPer100: 9, cPer100: 56, fPer100: 3.7, defaultGrams: 80 },
  { id: "boiled-potato", name: "Boiled potato (alu)", category: "Carb", basis: "cooked", kcalPer100: 87, pPer100: 1.9, cPer100: 20, fPer100: 0.1, defaultGrams: 200 },
  { id: "muri", name: "Puffed rice (muri)", category: "Carb", basis: "raw", kcalPer100: 368, pPer100: 7.5, cPer100: 82, fPer100: 0.5, defaultGrams: 40 },
  { id: "brown-bread", name: "Brown bread", category: "Carb", basis: "raw", kcalPer100: 247, pPer100: 9, cPer100: 44, fPer100: 3.2, defaultGrams: 60 },
  { id: "almonds", name: "Almonds (unsalted, not roasted)", category: "Fat", basis: "raw", kcalPer100: 579, pPer100: 21, cPer100: 22, fPer100: 50, defaultGrams: 15 },
  { id: "peanuts", name: "Peanuts / china badam (unsalted, not roasted)", category: "Fat", basis: "raw", kcalPer100: 567, pPer100: 26, cPer100: 16, fPer100: 49, defaultGrams: 15 },
  { id: "cashews", name: "Cashews (unsalted, not roasted)", category: "Fat", basis: "raw", kcalPer100: 553, pPer100: 18, cPer100: 30, fPer100: 44, defaultGrams: 15 },
  { id: "walnuts", name: "Walnuts (unsalted, not roasted)", category: "Fat", basis: "raw", kcalPer100: 654, pPer100: 15, cPer100: 14, fPer100: 65, defaultGrams: 15 },
  { id: "mustard-oil", name: "Mustard oil (shorisher tel)", category: "Fat", basis: "raw", kcalPer100: 884, pPer100: 0, cPer100: 0, fPer100: 100, defaultGrams: 5 },
  { id: "cooking-oil", name: "Cooking oil", category: "Fat", basis: "raw", kcalPer100: 884, pPer100: 0, cPer100: 0, fPer100: 100, defaultGrams: 5 },
  { id: "sesame-oil", name: "Sesame oil", category: "Fat", basis: "raw", kcalPer100: 884, pPer100: 0, cPer100: 0, fPer100: 100, defaultGrams: 5 },
  { id: "peanut-butter", name: "Natural peanut butter", category: "Fat", basis: "raw", kcalPer100: 588, pPer100: 25, cPer100: 20, fPer100: 50, defaultGrams: 15 },
  { id: "banana", name: "Banana (kola)", category: "Fruit", basis: "raw", kcalPer100: 89, pPer100: 1.1, cPer100: 23, fPer100: 0.3, defaultGrams: 115 },
  { id: "guava", name: "Guava (peyara)", category: "Fruit", basis: "raw", kcalPer100: 68, pPer100: 2.6, cPer100: 14, fPer100: 1, defaultGrams: 150 },
  { id: "papaya", name: "Papaya (pepe)", category: "Fruit", basis: "raw", kcalPer100: 43, pPer100: 0.5, cPer100: 11, fPer100: 0.3, defaultGrams: 150 },
  { id: "apple", name: "Apple", category: "Fruit", basis: "raw", kcalPer100: 52, pPer100: 0.3, cPer100: 14, fPer100: 0.2, defaultGrams: 150 },
  { id: "orange", name: "Orange (komola)", category: "Fruit", basis: "raw", kcalPer100: 47, pPer100: 0.9, cPer100: 12, fPer100: 0.1, defaultGrams: 150 },
  { id: "mango", name: "Mango (aam, seasonal)", category: "Fruit", basis: "raw", kcalPer100: 60, pPer100: 0.8, cPer100: 15, fPer100: 0.4, defaultGrams: 150 },
  { id: "watermelon", name: "Watermelon (tormuj, seasonal)", category: "Fruit", basis: "raw", kcalPer100: 30, pPer100: 0.6, cPer100: 8, fPer100: 0.2, defaultGrams: 200 },
  { id: "cucumber", name: "Cucumber (shosha)", category: "Vegetable", basis: "raw", kcalPer100: 15, pPer100: 0.7, cPer100: 3.6, fPer100: 0.1, defaultGrams: 100 },
  { id: "spinach", name: "Spinach (palong shak)", category: "Vegetable", basis: "raw", kcalPer100: 23, pPer100: 2.9, cPer100: 3.6, fPer100: 0.4, defaultGrams: 100 },
  { id: "lau", name: "Bottle gourd (lau)", category: "Vegetable", basis: "raw", kcalPer100: 15, pPer100: 0.6, cPer100: 3.4, fPer100: 0.1, defaultGrams: 150 },
  { id: "potol", name: "Pointed gourd (potol)", category: "Vegetable", basis: "raw", kcalPer100: 20, pPer100: 2, cPer100: 2.2, fPer100: 0.3, defaultGrams: 120 },
  { id: "jhinga", name: "Ridge gourd (jhinga)", category: "Vegetable", basis: "raw", kcalPer100: 17, pPer100: 0.6, cPer100: 3.4, fPer100: 0.2, defaultGrams: 120 },
  { id: "begun", name: "Eggplant (begun)", category: "Vegetable", basis: "raw", kcalPer100: 25, pPer100: 1, cPer100: 6, fPer100: 0.2, defaultGrams: 120 },
  { id: "cabbage", name: "Cabbage (badhakopi)", category: "Vegetable", basis: "raw", kcalPer100: 25, pPer100: 1.3, cPer100: 6, fPer100: 0.1, defaultGrams: 100 },
  { id: "cauliflower", name: "Cauliflower (phulkopi)", category: "Vegetable", basis: "raw", kcalPer100: 25, pPer100: 1.9, cPer100: 5, fPer100: 0.3, defaultGrams: 100 },
  { id: "carrot", name: "Carrot (gajor)", category: "Vegetable", basis: "raw", kcalPer100: 41, pPer100: 0.9, cPer100: 10, fPer100: 0.2, defaultGrams: 80 },
  { id: "tomato", name: "Tomato", category: "Vegetable", basis: "raw", kcalPer100: 18, pPer100: 0.9, cPer100: 3.9, fPer100: 0.2, defaultGrams: 80 },
  { id: "ilish", name: "Hilsa (ilish)", category: "Protein", basis: "raw", kcalPer100: 273, pPer100: 21.8, cPer100: 0, fPer100: 19.4, defaultGrams: 150 },
  { id: "prawn", name: "Prawns / shrimp", category: "Protein", basis: "raw", kcalPer100: 85, pPer100: 20, cPer100: 0, fPer100: 0.5, defaultGrams: 120 },
  { id: "salmon", name: "Salmon", category: "Protein", basis: "raw", kcalPer100: 208, pPer100: 20, cPer100: 0, fPer100: 13, defaultGrams: 150 },
  { id: "tuna-can", name: "Tuna, canned in water", category: "Protein", basis: "cooked", kcalPer100: 116, pPer100: 26, cPer100: 0, fPer100: 0.8, defaultGrams: 100 },
  { id: "mutton", name: "Mutton / goat", category: "Protein", basis: "raw", kcalPer100: 109, pPer100: 20.6, cPer100: 0, fPer100: 2.3, defaultGrams: 150 },
  { id: "chicken-thigh", name: "Chicken thigh (skinless)", category: "Protein", basis: "raw", kcalPer100: 121, pPer100: 19.7, cPer100: 0, fPer100: 4.1, defaultGrams: 150 },
  { id: "paneer", name: "Paneer", category: "Protein", basis: "raw", kcalPer100: 296, pPer100: 19, cPer100: 4, fPer100: 23, defaultGrams: 50 },
  { id: "greek-yogurt", name: "Greek yogurt (plain, low-fat)", category: "Protein", basis: "raw", kcalPer100: 73, pPer100: 10, cPer100: 3.9, fPer100: 1.9, defaultGrams: 150 },
  { id: "whey", name: "Whey protein powder", category: "Protein", basis: "raw", kcalPer100: 400, pPer100: 80, cPer100: 8, fPer100: 6, defaultGrams: 30 },
  { id: "tofu", name: "Tofu (firm)", category: "Protein", basis: "raw", kcalPer100: 144, pPer100: 17, cPer100: 3, fPer100: 9, defaultGrams: 100 },
  { id: "soya-chunks", name: "Soya chunks (dry)", category: "Protein", basis: "raw", kcalPer100: 345, pPer100: 52, cPer100: 33, fPer100: 0.5, defaultGrams: 30 },
  { id: "whole-milk", name: "Whole milk", category: "Protein", basis: "raw", kcalPer100: 61, pPer100: 3.2, cPer100: 4.8, fPer100: 3.3, defaultGrams: 250 },
  { id: "brown-rice", name: "Brown rice (cooked)", category: "Carb", basis: "cooked", kcalPer100: 123, pPer100: 2.7, cPer100: 25.6, fPer100: 1, defaultGrams: 200 },
  { id: "paratha", name: "Paratha", category: "Carb", basis: "cooked", kcalPer100: 326, pPer100: 6.4, cPer100: 45, fPer100: 13, defaultGrams: 80 },
  { id: "white-bread", name: "White bread", category: "Carb", basis: "raw", kcalPer100: 265, pPer100: 9, cPer100: 49, fPer100: 3.2, defaultGrams: 60 },
  { id: "pasta", name: "Pasta (cooked)", category: "Carb", basis: "cooked", kcalPer100: 158, pPer100: 5.8, cPer100: 31, fPer100: 0.9, defaultGrams: 200 },
  { id: "noodles", name: "Noodles (cooked)", category: "Carb", basis: "cooked", kcalPer100: 138, pPer100: 4.5, cPer100: 25, fPer100: 2.1, defaultGrams: 200 },
  { id: "sweet-potato", name: "Sweet potato (boiled)", category: "Carb", basis: "cooked", kcalPer100: 76, pPer100: 1.4, cPer100: 17.7, fPer100: 0.1, defaultGrams: 200 },
  { id: "chira", name: "Flattened rice (chira)", category: "Carb", basis: "raw", kcalPer100: 350, pPer100: 6.6, cPer100: 77, fPer100: 1.2, defaultGrams: 50 },
  { id: "corn-flakes", name: "Corn flakes", category: "Carb", basis: "raw", kcalPer100: 357, pPer100: 7.5, cPer100: 84, fPer100: 0.4, defaultGrams: 40 },
  { id: "chicken-biryani", name: "Chicken biryani (approx.)", category: "Other", basis: "cooked", kcalPer100: 170, pPer100: 8, cPer100: 20, fPer100: 6.5, defaultGrams: 350 },
  { id: "khichuri", name: "Khichuri (approx.)", category: "Other", basis: "cooked", kcalPer100: 130, pPer100: 4, cPer100: 21, fPer100: 3.3, defaultGrams: 300 },
  { id: "beef-curry", name: "Beef curry (approx.)", category: "Other", basis: "cooked", kcalPer100: 180, pPer100: 16, cPer100: 4, fPer100: 11, defaultGrams: 150 },
  { id: "chicken-curry", name: "Chicken curry (approx.)", category: "Other", basis: "cooked", kcalPer100: 140, pPer100: 14, cPer100: 4, fPer100: 7.5, defaultGrams: 150 },
  { id: "singara", name: "Singara / samosa (approx.)", category: "Other", basis: "cooked", kcalPer100: 310, pPer100: 5, cPer100: 32, fPer100: 18, defaultGrams: 60 },
  { id: "burger", name: "Burger (approx.)", category: "Other", basis: "cooked", kcalPer100: 254, pPer100: 13, cPer100: 24, fPer100: 12, defaultGrams: 200 },
  { id: "pizza", name: "Pizza (approx.)", category: "Other", basis: "cooked", kcalPer100: 266, pPer100: 11, cPer100: 33, fPer100: 10, defaultGrams: 120 },
  { id: "fries", name: "French fries", category: "Other", basis: "cooked", kcalPer100: 312, pPer100: 3.4, cPer100: 41, fPer100: 15, defaultGrams: 100 },
  { id: "butter", name: "Butter", category: "Fat", basis: "raw", kcalPer100: 717, pPer100: 0.9, cPer100: 0.1, fPer100: 81, defaultGrams: 10 },
  { id: "ghee", name: "Ghee", category: "Fat", basis: "raw", kcalPer100: 884, pPer100: 0, cPer100: 0, fPer100: 100, defaultGrams: 10 },
  { id: "olive-oil", name: "Olive oil", category: "Fat", basis: "raw", kcalPer100: 884, pPer100: 0, cPer100: 0, fPer100: 100, defaultGrams: 10 },
  { id: "cheese", name: "Cheddar cheese", category: "Fat", basis: "raw", kcalPer100: 403, pPer100: 25, cPer100: 1.3, fPer100: 33, defaultGrams: 30 },
  { id: "dates", name: "Dates (khejur)", category: "Fruit", basis: "raw", kcalPer100: 277, pPer100: 1.8, cPer100: 75, fPer100: 0.2, defaultGrams: 25 },
  { id: "grapes", name: "Grapes", category: "Fruit", basis: "raw", kcalPer100: 69, pPer100: 0.7, cPer100: 18, fPer100: 0.2, defaultGrams: 100 },
  { id: "pineapple", name: "Pineapple (anarosh)", category: "Fruit", basis: "raw", kcalPer100: 50, pPer100: 0.5, cPer100: 13, fPer100: 0.1, defaultGrams: 150 },
  { id: "jackfruit", name: "Jackfruit (kathal)", category: "Fruit", basis: "raw", kcalPer100: 95, pPer100: 1.7, cPer100: 23, fPer100: 0.6, defaultGrams: 150 },
  { id: "litchi", name: "Litchi (lichu)", category: "Fruit", basis: "raw", kcalPer100: 66, pPer100: 0.8, cPer100: 16.5, fPer100: 0.4, defaultGrams: 100 },
  { id: "broccoli", name: "Broccoli", category: "Vegetable", basis: "raw", kcalPer100: 34, pPer100: 2.8, cPer100: 6.6, fPer100: 0.4, defaultGrams: 100 },
  { id: "pumpkin", name: "Pumpkin (mishti kumra)", category: "Vegetable", basis: "raw", kcalPer100: 26, pPer100: 1, cPer100: 6.5, fPer100: 0.1, defaultGrams: 150 },
  { id: "green-beans", name: "Green beans", category: "Vegetable", basis: "raw", kcalPer100: 31, pPer100: 1.8, cPer100: 7, fPer100: 0.2, defaultGrams: 100 },
  { id: "onion", name: "Onion (peyaj)", category: "Vegetable", basis: "raw", kcalPer100: 40, pPer100: 1.1, cPer100: 9.3, fPer100: 0.1, defaultGrams: 50 },
  { id: "sugar", name: "Sugar", category: "Other", basis: "raw", kcalPer100: 387, pPer100: 0, cPer100: 100, fPer100: 0, defaultGrams: 5 },
  { id: "honey", name: "Honey", category: "Other", basis: "raw", kcalPer100: 304, pPer100: 0.3, cPer100: 82, fPer100: 0, defaultGrams: 15 },
  { id: "cola", name: "Cola", category: "Other", basis: "raw", kcalPer100: 42, pPer100: 0, cPer100: 10.6, fPer100: 0, defaultGrams: 250 },
  { id: "milk-tea", name: "Milk tea with sugar (approx.)", category: "Other", basis: "cooked", kcalPer100: 45, pPer100: 1, cPer100: 7.5, fPer100: 1.2, defaultGrams: 150 },
  { id: "dark-chocolate", name: "Dark chocolate", category: "Other", basis: "raw", kcalPer100: 598, pPer100: 7.8, cPer100: 46, fPer100: 43, defaultGrams: 20 },
];

export function calcMacros(item: BdFoodItem, grams: number) {
  const ratio = grams / 100;
  return {
    kcal: Math.round(item.kcalPer100 * ratio),
    p: Math.round(item.pPer100 * ratio),
    c: Math.round(item.cPer100 * ratio),
    f: Math.round(item.fPer100 * ratio),
  };
}

