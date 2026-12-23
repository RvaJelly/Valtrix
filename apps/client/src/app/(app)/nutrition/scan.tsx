import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { BarcodeScanner } from '@/components/barcode-scanner';
import { FoodSheet } from '@/components/food-sheet';
import { t } from '@/i18n';
import {
  dayKey,
  foodName,
  FoodError,
  hasNutrition,
  isDayKey,
  isMeal,
  lookupBarcode,
  mealForNow,
  type Food,
} from '@/lib/food';
import { useGoBack } from '@/lib/nav';
import { addToDiary, findMyFood } from '@/lib/nutrition';

// Scan a barcode (or type its number) and add the food to the diary. Barcodes the
// person saved themselves are found first; unknown ones go to "Enter it yourself".
export default function ScanFood() {
  const goBack = useGoBack();
  const params = useLocalSearchParams<{ meal?: string; day?: string }>();
  const meal = isMeal(params.meal) ? params.meal : mealForNow();
  const day = isDayKey(params.day) ? params.day : dayKey(new Date());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [food, setFood] = useState<Food | null>(null);

  async function lookUp(code: string) {
    setBusy(true);
    setMessage(null);
    try {
      const found = (await findMyFood(code).catch(() => null)) ?? (await lookupBarcode(code));
      if (found && hasNutrition(found)) {
        // Stays busy while the food is open, so the camera doesn't scan behind it.
        setFood(found);
        return;
      }
      // A product with no name is stored as the English "Unnamed product" (lib/food.ts foodName): the form starts
      // with an empty name then, for the person to type the food's own.
      const name = found && foodName(found.name) === found.name ? found.name : '';
      router.replace({
        pathname: '/nutrition/custom',
        params: { meal, day, barcode: code, name, brand: found?.brand ?? '', known: found ? 'yes' : '' },
      });
    } catch (e) {
      setMessage(e instanceof FoodError ? e.message : t('client.food.scan.failed'));
      setBusy(false);
    }
  }

  function close() {
    goBack('/nutrition');
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false, animation: 'slide_from_bottom' }} />
      <BarcodeScanner onCode={lookUp} busy={busy} message={message} onClose={close} />
      <FoodSheet
        mode="add"
        food={food}
        actionLabel={t('client.food.addTo', { meal })}
        onClose={() => {
          setFood(null);
          setBusy(false);
        }}
        onSubmit={async (amount, unit) => {
          if (!food) return;
          await addToDiary(food, amount, unit, meal, day);
          setFood(null);
          router.dismissTo('/nutrition');
        }}
      />
    </>
  );
}
