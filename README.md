# אחי חנית - לוחות משימות (Trello-style)

אפליקציית ניהול משימות לצוות בסגנון Trello: לוחות, רשימות, כרטיסים עם גרירה, תגיות, תאריכי יעד, צ׳קליסטים, תגובות, קבצים מצורפים והקצאת אנשים.
בנויה כ־PWA: עובדת בדפדפן במחשב, ואפשר להתקין אותה על הטלפון כמו אפליקציה ("הוספה למסך הבית").
עברית מימין לשמאל כברירת מחדל, עם כפתור מעבר לאנגלית.

**טכנולוגיות:** React + TypeScript + Vite, Firebase (Authentication עם Google, Firestore, Storage, Hosting), dnd-kit לגרירה (עובד גם במגע).

---

## הקמת Firebase (פעם אחת, כ־10 דקות)

1. **יצירת פרויקט:** נכנסים ל־<https://console.firebase.google.com>, לוחצים *Create a project* (Google Analytics לא חובה).
2. **תוכנית Blaze:** כדי להשתמש ב־Storage (קבצים מצורפים) צריך לעבור לתוכנית *Blaze* (תשלום לפי שימוש). לצוות של ~21 איש זה בפועל בחינם או כמה סנטים בחודש. כדאי להגדיר Budget alert.
3. **Authentication:** בתפריט *Build → Authentication → Get started → Sign-in method* מפעילים **Google**.
   - בלשונית *Settings → Authorized domains* מוסיפים את הדומיין שבו האפליקציה תרוץ (אם משתמשים ב־Firebase Hosting, הדומיינים `*.web.app` כבר שם).
4. **Firestore:** *Build → Firestore Database → Create database* → מיקום `eur3` (אירופה) או `me-west1` (תל אביב) → *Production mode*.
5. **Storage:** *Build → Storage → Get started* → אותו מיקום.
6. **אפליקציית ווב:** *Project settings (⚙) → Your apps → `</>` Web* → נותנים שם → מעתיקים את ערכי `firebaseConfig`.
7. **קובץ הגדרות מקומי:**
   ```bash
   cp .env.example .env.local
   ```
   וממלאים את הערכים מסעיף 6.

## הרצה מקומית

דרוש Node.js 20 ומעלה.

```bash
npm install
npm run dev
```

ואז פותחים את הכתובת שמופיעה (בדרך כלל <http://localhost:5173>).

### הרצה בלי פרויקט Firebase (אמולטור מקומי)

לפיתוח ובדיקות אפשר להריץ הכול על המחשב, בלי חשבון Firebase (דרוש Java 21 ומעלה):

```bash
npm run emulators      # בחלון אחד: Auth + Firestore + Storage מקומיים, עם חוקי האבטחה
npm run dev:emu        # בחלון שני: האפליקציה מחוברת לאמולטור
```

## העלאה לאוויר (Firebase Hosting)

```bash
npx firebase login
cp .firebaserc.example .firebaserc   # ומחליפים את YOUR-FIREBASE-PROJECT-ID במזהה הפרויקט
npm run deploy                        # בונה ומעלה: האתר, חוקי Firestore וחוקי Storage
```

בסוף תקבלו כתובת כמו `https://<project-id>.web.app`. את הכתובת הזו שולחים לצוות.

**התקנה בטלפון:** פותחים את הכתובת ב־Chrome (אנדרואיד) או Safari (אייפון) → תפריט שיתוף / ⋮ → *הוספה למסך הבית*.

## הרשאות וצוות

- כל מי שמתחבר עם Google נשמר ברשימת המשתמשים, ואז אפשר להוסיף אותו ללוחות דרך ⚙ *הגדרות לוח*.
- כל אחד רואה רק לוחות שהוא חבר בהם. רק יוצר הלוח יכול למחוק אותו.
- **הגבלה לאנשי הצוות בלבד (מומלץ):** ב־Firestore יוצרים אוסף `config` ובו מסמך `access` עם שדה `emails` מסוג *array* שמכיל את כתובות המייל של הצוות (באותיות קטנות). מרגע שהמסמך קיים, רק המיילים ברשימה יכולים לקרוא ולכתוב.

## מבנה הנתונים (Firestore)

```
users/{uid}                         פרופיל: שם, מייל, תמונה
boards/{boardId}                    כותרת, צבע, בעלים, memberIds[], labels[]
boards/{boardId}/lists/{listId}     כותרת, pos (מיקום)
boards/{boardId}/cards/{cardId}     listId, כותרת, תיאור, pos, labelIds[], memberIds[],
                                    dueDate, dueComplete, checklists[], attachments[], commentCount, coverColor
boards/{boardId}/cards/{cardId}/comments/{id}
```

הסדר נשמר במספר `pos` (fractional indexing), כך שגרירה מעדכנת מסמך אחד בלבד.
הקבצים נשמרים ב־Storage תחת `boards/{boardId}/cards/{cardId}/`. מגבלה: 20MB לקובץ.

## עיצוב "אחי חנית"

העיצוב בנוי לפי הסקיצה של חנית (רקע ספינה, סרגל צד, רשימות כהות). כל המיתוג מרוכז כאן:

| מה | איפה |
| --- | --- |
| צבעים, פונט, רדיוסים | `src/styles.css` (הבלוק `:root` בראש הקובץ) |
| שם האפליקציה, סלוגן, צבעי לוחות ותגיות | `src/brand.ts` |
| סמל, תמונת רקע ואייקונים | `src/assets/shield.webp`, `src/assets/sea.webp`, `public/icon-192.png`, `public/icon-512.png` |
| שם וצבע בהתקנה לטלפון | `vite.config.ts` (manifest) ו־`index.html` (`theme-color`) |

## פקודות

| פקודה | מה עושה |
| --- | --- |
| `npm run dev` | שרת פיתוח |
| `npm run build` | בדיקת טיפוסים ובנייה לתיקייה `dist` |
| `npm run deploy` | בנייה והעלאה ל־Firebase |
| `npm run build:demo` | גרסת הדגמה בקובץ HTML אחד עם נתוני דוגמה, בלי Firebase (`dist-demo/index.html`) |
| `npm run emulators` / `npm run dev:emu` | הרצה מקומית מול אמולטור Firebase |
