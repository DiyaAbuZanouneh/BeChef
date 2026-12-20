# دليل دراسة الـ Frontend لمشروع BeChef

> المسارات كلها نسبة لمجلد `frontend/src` إلا إذا ذُكر غير هيك.

## الفهرس
1. الصورة الكبيرة
2. توزيع الملفات
3. الـ Routes
4. Redux
5. الـ Hooks
6. المكتبات
7. CSS و CSS Modules
8. أسئلة متوقعة من المدرب
9. CORS
10. الـ Flow الكامل من Frontend إلى Backend

---

## 1. الصورة الكبيرة

المشروع **SPA** (Single Page Application) مبني بـ **React 19** و **Vite**. المتصفح يحمّل صفحة HTML واحدة، وبعدها React Router يبدّل المحتوى بدون إعادة تحميل. البيانات تأتي من **Laravel API** على `http://localhost:8000/api`.

مسار البيانات:

```
Component → dispatch(thunk) → service → axiosClient → Laravel API
                                                          ↓
Component ← useAppSelector ← Redux store ← slice (reducer) ← response
```

بعض الصفحات (خصوصاً العامة) لا تمر بـ Redux: تستدعي `axiosClient` مباشرة وتخزن النتيجة في `useState`.

### نقطة البداية

`main.jsx` يرسم التطبيق بهذا الترتيب:

```jsx
<StrictMode>              // فحوصات إضافية وقت التطوير
  <Provider store={store}>  // يوصل Redux لكل المكونات
    <BrowserRouter>         // يفعّل الـ routing
      <App />
    </BrowserRouter>
  </Provider>
</StrictMode>
```

`App.jsx` يعمل ثلاثة أشياء:
- `dispatch(fetchMe())` مرة عند فتح الموقع، ليعرف من صاحب الـ token المخزن.
- يعرض `<AppRoutes />`.
- يعرض `<ToastProvider />` (الإشعارات المنبثقة).

---

## 2. توزيع الملفات

| المجلد | وظيفته | أمثلة |
|---|---|---|
| `api/` | إعداد axios المركزي | `axiosClient.js` |
| `app/` | إعداد Redux | `store.js`, `hooks.js`, `createApiThunk.js` |
| `routes/` | تعريف المسارات وحمايتها | `AppRoutes.jsx`, `ProtectedRoute.jsx`, `DocumentTitle.jsx` |
| `layouts/` | الهيكل المشترك (navbar, sidebar, footer) | `PublicLayout`, `AdminLayout`, `ChefLayout`, `StudentLayout`, `BrandShell`, `AuthLayout` |
| `pages/` | الصفحات مقسمة حسب الجمهور | `public/`, `student/`, `chef/`, `admin/`, `profile/` |
| `features/` | كل ميزة مع ملفاتها (slice + service + selectors + أحياناً الصفحة) | `auth/`, `notifications/`, `admin/categories/` |
| `components/` | مكونات يعاد استخدامها | `ui/`, `profile/`, `reviews/`, `notifications/` |
| `styles/` | متغيرات التصميم والأساسيات | `tokens.css`, `base.css` |
| `config/` | إعدادات ثابتة | `navigation.js` |
| `utils/` | دوال مساعدة | `url.js` (`storageUrl`, `initials`) |
| `assets/` | صور وفيديو | |

**هذا تنظيم Feature-based:** كل ما يخص ميزة واحدة في مكان واحد. مثال `features/admin/categories/`:

| الملف | مسؤوليته |
|---|---|
| `categoriesService.js` | طلبات HTTP فقط، بدون Redux |
| `categoriesSlice.js` | الـ state والـ thunks والـ reducers |
| `CategoriesPage.jsx` | الواجهة |
| `CategoriesPage.css` | التنسيق |

**ليش الفصل؟** لو تغير رابط الـ API نعدل الـ service فقط، ولو تغير الشكل نعدل الـ CSS أو JSX فقط.

### مكتبة المكونات `components/ui`

`Avatar, Button, Card, ConfirmDialog, DataTable, FormInput, ImageUpload, Loader, Modal, ToastProvider, notify`، وكلها تُصدَّر من `index.js` فنكتب:

```js
import { Button, Modal, notify } from '../components/ui'
```

---

## 3. الـ Routes

المكتبة `react-router-dom` (v7). كل المسارات في `routes/AppRoutes.jsx`.

### الفكرة الأساسية: Nested Routes و `<Outlet />`

```jsx
<Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>   // 1) فحص الصلاحية
  <Route path="/admin" element={<AdminLayout />}>                    // 2) الهيكل
    <Route index element={<AdminDashboard />} />                     // 3) /admin
    <Route path="users" element={<UsersPage />} />                   // /admin/users
  </Route>
</Route>
```

`<Outlet />` هو المكان الذي تظهر فيه الصفحة الابنة داخل الأب. فالـ sidebar يبقى ثابتاً ويتغير المحتوى فقط.

### جدول المسارات

**عامة** (داخل `PublicLayout`: navbar + footer)

| المسار | الصفحة |
|---|---|
| `/` | Home |
| `/courses`, `/courses/:id` | قائمة الدورات، تفاصيل دورة |
| `/chefs`, `/chefs/:id` | الشيفات، بروفايل شيف |
| `/about`, `/faq`, `/contact` | صفحات تعريفية وتواصل |
| `/analyze` | تعريف بمحلل الطعام |
| `/login`, `/register`, `/forgot-password`, `/admin/login` | المصادقة |
| `/ui-demo` | صفحة تجربة مكونات الـ UI |
| `*` | NotFound (404) |

**Admin** (`/admin`): index (Dashboard)، `chefs`، `users`، `categories`، `courses`، `messages`، `reviews`، `badges`، `profile`، `notifications`.

**Chef** (`/chef`): index، `courses`، `courses/new`، `courses/:courseId/edit`، `courses/:courseId/lessons`، `courses/:courseId/recipes`، `profile`، `notifications`.

**Student**: `/courses/:id/learn` (مشغل الدورة، بدون StudentLayout)، وتحت `/student`: index، `courses`، `badges`، `profile`، `notifications`، `analyze`، `history/:reportId?`.

### مفاهيم لازم تعرفها
- `:id` هو **dynamic param** ونقرأه بـ `useParams()`.
- `:reportId?` علامة `?` تعني أنه اختياري.
- `index` هو المسار الافتراضي للأب.
- `path="*"` يلتقط أي مسار غير معروف. داخل لوحات التحكم يعرض `ComingSoon`.
- `courses/new` و `courses/:courseId/edit` يستخدمان **نفس المكون** `CreateCourse`، ويميز بينهما بوجود `courseId`.
- `MyProfile` و `NotificationsPage` مشتركين بين الأدوار الثلاثة.

### `ProtectedRoute`: الحماية حسب الدور

بالترتيب:
1. إذا `sessionChecked` = false يعرض "Loading..." (ننتظر جواب `/me` بعد الـ refresh، وإلا سنطرد مستخدماً مسجلاً بالغلط).
2. غير مسجل: `<Navigate>` إلى `/login`، أو `/admin/login` لصفحات الأدمن، ويحفظ المكان في `state={{ from: location }}`.
3. دوره غير مسموح: يرجعه للوحة دوره عبر `dashboardPath(role)`.
4. غير ذلك: `<Outlet />`.

> **مهم جداً:** هذه حماية **واجهة فقط** لتحسين تجربة المستخدم. الحماية الحقيقية في الـ backend، لأن أي شخص يستطيع تعديل كود المتصفح.

### `DocumentTitle`
مكون لا يعرض شيئاً (`return null`)، يغير عنوان تبويب المتصفح عند تغير `pathname`.

---

## 4. Redux

المكتبة: **Redux Toolkit** (`@reduxjs/toolkit`) مع `react-redux`.

### ليش Redux؟
لأن بعض البيانات يحتاجها أكثر من مكون بعيدين عن بعض. مثلاً المستخدم الحالي يحتاجه الـ Navbar و ProtectedRoute والـ Dashboard. بدونه نمرر props طبقة طبقة (**prop drilling**).

### المصطلحات

| المصطلح | معناه |
|---|---|
| **Store** | مخزن واحد لكل الـ state العام |
| **Slice** | جزء من الـ store مع الـ reducers الخاصة به |
| **Action** | كائن يصف ما حدث `{ type, payload }` |
| **Reducer** | دالة تأخذ الـ state والـ action وترجع state جديد |
| **Dispatch** | إرسال action إلى الـ store |
| **Selector** | دالة تقرأ جزءاً من الـ state |
| **Thunk** | action غير متزامن (طلب API) |
| **Middleware** | طبقة تمر بها الـ actions للقيام بأعمال جانبية |

### الـ Store (`app/store.js`)

| المفتاح | ماذا يخزن |
|---|---|
| `auth` | المستخدم، الـ token، حالة الدخول |
| `notifications` | الإشعارات وعدد غير المقروء |
| `chefCourses` | دورات الشيف |
| `contactReviews` | رسائل التواصل والتقييمات (للأدمن) |
| `adminStats` | إحصائيات لوحة الأدمن |
| `chefApprovals` | طلبات الشيفات المعلقة |
| `users`, `categories`, `courses`, `badges` | إدارة الأدمن |

### Thunks و `createApiThunk`

`createApiThunk` غلاف كتبناه حول `createAsyncThunk` حتى يرجع كل خطأ بنفس الشكل `{ message, errors, status }`:

```js
try {
  return await request(arg)
} catch (error) {
  return rejectWithValue(toErrorPayload(error))
}
```

كل thunk ينتج **ثلاث actions** تلقائياً: `pending` ثم `fulfilled` أو `rejected`. والـ slice يستقبلها في `extraReducers`.

**الفرق بين `reducers` و `extraReducers`:**
- `reducers`: actions تخص الـ slice نفسه (مثل `clearAuthError`).
- `extraReducers`: استجابة لـ actions معرفة خارجه (الـ thunks، أو أحداث slice آخر).

**`addCase`** لـ action واحد، و **`addMatcher`** مع `isAnyOf(...)` لمجموعة actions.

### مثال كامل: تسجيل الدخول (احفظه!)

1. المستخدم يضغط "Log in" في `pages/public/Login.jsx`:
   ```js
   dispatch(login(form))
   ```
2. يُرسل `auth/login/pending` فيصبح `status = 'loading'` والزر يعرض spinner.
3. الـ thunk يستدعي `authService.login` وهي تعمل `POST /login`.
4. **نجاح** (`fulfilled`):
   - `applyLogin` يخزن `user` و `token`.
   - `authListener` يحفظ الـ token في `localStorage`.
   - الـ slices التي فيها بيانات تخص المستخدم السابق ترجع لحالتها الأولى.
5. المكون يقرأ `user` بـ `useAppSelector(selectUser)`، فيعيد الرسم ويعمل `<Navigate>` للوحة المناسبة.
6. **فشل** (`rejected`): يخزن `error`، وتظهر رسالة كل حقل من `error.errors.email[0]`.

### الحفاظ على الجلسة بعد الـ refresh

1. `initialState` في `authSlice` يقرأ الـ token من `localStorage`.
2. `sessionChecked: !token` أي إذا لا يوجد token فلا داعي للانتظار.
3. `App` يعمل `dispatch(fetchMe())` فيسأل `GET /me`.
4. `condition` في `fetchMe` يلغي الطلب إذا لا يوجد token أو الطلب جارٍ.

### `axiosClient`: ال interceptors

- **Request:** يضيف `Authorization: Bearer <token>` لكل طلب.
- **Response:** إذا رجع `401` ومعنا token (انتهت صلاحيته) يعمل `unauthorized()` فيُمسح كل شيء.

`axiosClient` **لا يستورد الـ store**. الـ store هو الذي يمرر له الدوال عبر `configureApiClient`، لمنع **circular dependency**.

### Listener Middleware (`features/auth/authListeners.js`)

الـ reducer يجب أن يكون **pure function** (بدون localStorage أو طلبات). لذلك الأعمال الجانبية في listener:
- بعد login / register: `tokenStorage.set(token)`.
- بعد logout / unauthorized: `tokenStorage.clear()` و `clearCheckoutReturn()`.

### ليش `state.user = ...` مسموح؟
لأن Redux Toolkit يستخدم مكتبة **Immer** داخلياً: نكتب كأننا نعدل، وهي تنشئ نسخة جديدة (immutability محفوظة).

### حماية من Race Condition
في `chefCourses`, `contactReviews`, `adminStats`, `chefApprovals`:

```js
.addCase(fetch.pending, (state, action) => { state.requestId = action.meta.requestId })
.addCase(fetch.fulfilled, (state, action) => {
  if (state.requestId !== action.meta.requestId) return  // رد قديم، تجاهله
})
```

لو أرسلنا طلبين ووصل القديم بعد الجديد، لا يكتب فوقه.

### إعادة ضبط البيانات
`notifications`, `chefCourses`, `contactReviews`, `adminStats`, `chefApprovals` ترجع لـ `initialState` عند login أو logout، حتى لا يرى مستخدم بيانات غيره. (slices الإدارة `users`, `categories`, `courses`, `badges` لا تعمل هذا حالياً.)

---

## 5. الـ Hooks

**الـ Hook** دالة تبدأ بـ `use` تعطي المكون قدرات React. **قاعدتان:** لا تُستدعى داخل `if` أو loop، ولا تُستدعى إلا داخل مكون أو hook آخر.

### 5.1 من React

#### `useState` (الأكثر استخداماً)
متغير يتذكره React، وتغييره يعيد رسم المكون.
- `Login.jsx`: `const [form, setForm] = useState({ email: "", password: "" })`
- **Lazy initialization:** `useState(() => readCollapsed(key))` في `BrandShell`، الدالة تُنفذ أول مرة فقط.
- **Functional update:** `setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))` يعتمد على آخر قيمة.

#### `useEffect`
لتنفيذ **side effects** بعد الرسم: طلبات، timers، event listeners.

| الصيغة | متى تعمل |
|---|---|
| `useEffect(fn)` | بعد كل رسم |
| `useEffect(fn, [])` | مرة عند ظهور المكون |
| `useEffect(fn, [a, b])` | عند تغير `a` أو `b` |
| `return () => {...}` | **cleanup** قبل التنفيذ التالي أو عند اختفاء المكون |

أمثلة:
| المكان | ماذا يفعل |
|---|---|
| `App.jsx` | `fetchMe` عند فتح الموقع |
| `CategoriesPage` | يجلب التصنيفات عند تغير `currentPage` |
| `NotificationBell` | **Polling**: يحدّث الإشعارات كل دقيقة والتبويب ظاهر، والـ cleanup يلغي الـ interval |
| `Courses.jsx` | **Debounce**: ينتظر 400ms بعد الكتابة قبل البحث |
| `Courses.jsx`, `ChefProfile` | `AbortController` لإلغاء الطلب القديم |
| `Modal`, `BrandShell` | إغلاق بـ Escape ومنع تمرير الخلفية |
| `Home.jsx` | `IntersectionObserver` يوقف الفيديو عند خروجه من الشاشة |
| `Login.jsx` | cleanup فقط: يمسح الخطأ عند مغادرة الصفحة |

#### `useRef`
صندوق `ref.current` يبقى بين الرسمات، و**تغييره لا يعيد الرسم**. له استخدامان:
1. **الوصول لعنصر DOM:** `dialogRef.current.focus()` في `Modal`، عنصر الفيديو في `Home`.
2. **تخزين قيمة:** `activeRequest` في `StudentFoodAnalyzer` (الـ AbortController ومنع الإرسال المزدوج)، و `onCloseRef` في `Modal`.

#### `useMemo`
يخزن **نتيجة حساب** ولا يعيده إلا إذا تغيرت الـ dependencies.
- `CategoriesPage`: `filteredCategories` يعتمد على `[categories, search]`.
- `CoursesPage` (أدمن)، `BrandShell` (خريطة الصفحات للـ breadcrumb)، `AdminDashboard` (تنسيق الإيرادات).

#### `useCallback`
يخزن **الدالة نفسها** حتى لا تُنشأ من جديد كل رسم. مفيد عندما تكون dependency لـ `useEffect`.
- `NotificationBell` (`refresh`)، `useAdminCollection` (`loadPage`)، `Courses` و `Chefs` (`update`)، `CourseRecipes` (`closeDrawer`).

#### `useId`
ينتج id فريد، لربط `<label htmlFor>` بالحقل (**accessibility**). في `FormInput`, `ImageUpload`, `Modal`, `ChefAnalytics`.

#### `useLayoutEffect`
مثل `useEffect` لكنه يعمل **قبل** أن يرسم المتصفح الشاشة. في `Home.jsx` فقط: يقيس ارتفاع الـ navbar (مع `ResizeObserver`) حتى لا يحدث "وميض" في التخطيط.

### 5.2 من React Router

| Hook | وظيفته | أين |
|---|---|---|
| `useParams` | يقرأ `:id` من المسار | `CourseDetails`, `CoursePlayer`, `CreateCourse`, `CourseLessons` |
| `useSearchParams` | يقرأ ويكتب `?q=..&page=2` | `Courses`, `Chefs`, `ChefProfile`, `Login`, `AdminMessages` |
| `useNavigate` | تنقل من الكود | `NotificationBell`, `CreateCourse`, `CoursePlayer` |
| `useLocation` | المسار الحالي و `state` | `ProtectedRoute`, `DocumentTitle`, `Login`, `BrandShell` |

**ليش الفلاتر في الـ URL (`useSearchParams`)؟** حتى تبقى بعد الـ refresh، ويمكن مشاركة الرابط، ويعمل زر الرجوع.

### 5.3 من react-redux

`app/hooks.js`:
```js
export const useAppDispatch = useDispatch
export const useAppSelector = useSelector
```
- `useAppSelector(selector)` يقرأ من الـ store ويعيد الرسم عند تغير القيمة.
- `useAppDispatch()` يرسل actions.
- أعدنا تسميتهما ليكون هناك **مكان واحد للتغيير** لاحقاً.

### 5.4 Custom Hooks (من كتابتنا)

| Hook | الملف | وظيفته |
|---|---|---|
| `useAdminCollection` | `features/contactReviews/useAdminCollection.js` | يجمع جلب قائمة + pagination + حالة التحميل والخطأ. تستخدمه `AdminMessages` و `AdminReviews` |
| `useChefPublicId` | `features/chefCourses/useChefPublicId.js` | يجلب الـ public id للشيف لرابط بروفايله العام. في `ChefLayout` و `PublicNavbar` |
| `usePublicRequest` | داخل `pages/public/ChefProfile.jsx` | طلب GET مع إلغاء وإعادة محاولة. يرجع `[result, retry]` |
| `useCountUp` | داخل `pages/chef/ChefDashboard.jsx` | animation لعدّ الأرقام بـ `requestAnimationFrame`، ويحترم `prefers-reduced-motion` |

**ليش custom hook؟** لإعادة استخدام **المنطق** (وليس الشكل) وتنظيف المكون.

---

## 6. المكتبات

| المكتبة | وظيفتها | أين |
|---|---|---|
| `react`, `react-dom` | بناء الواجهة | كل المشروع. `createPortal` في `Modal` و `CourseRecipes` |
| `react-router-dom` | التنقل | `routes/`, `layouts/`, الصفحات |
| `@reduxjs/toolkit` | إدارة الحالة | `app/`, ملفات الـ slices |
| `react-redux` | ربط React بـ Redux | `main.jsx` (Provider)، `app/hooks.js` |
| `axios` | طلبات HTTP (instance و interceptors) | `api/axiosClient.js` |
| `lucide-react` | أيقونات SVG | الـ layouts والصفحات |
| `react-hot-toast` | إشعارات منبثقة | `components/ui/toast.js` و `ToastProvider.jsx` |
| `recharts` | رسوم بيانية | `AdminDashboardCharts.jsx`, `ChefAnalytics.jsx` |
| `react-is` | تحتاجها `recharts` | لا نستوردها مباشرة |
| `three` | رسوم 3D | `HeroKitchen3D.jsx`, `HeroLessonPortal3D.jsx` (انظر الملاحظة) |
| `@fontsource-variable/inter` | خط Inter محلياً | `index.css` |
| `vite` | dev server و build | `vite.config.js` |
| `eslint` | فحص جودة الكود | `eslint.config.js` |

> ⚠️ **ملاحظة عن `three`:** ملفا الـ 3D **غير مستوردين في أي مكان حالياً**. الصفحة الرئيسية تعرض **فيديو** (`hero-kitchen.mp4`). إذا سألك المدرب قل: "كانت تجربة لخلفية 3D واستبدلناها بفيديو" فقط إذا كان هذا ما حصل فعلاً.

**ليش `createPortal` في الـ Modal؟** ليُرسم داخل `document.body` مباشرة، فلا يتأثر بـ `overflow` أو `z-index` للأب.

**ليش axios وليس fetch؟** interceptors، وتحويل JSON تلقائي، ورمي خطأ عند 4xx/5xx، و `baseURL` واحد.

---

## 7. CSS و CSS Modules

لا يوجد Tailwind ولا Bootstrap. كله CSS عادي + CSS Modules.

### الطبقات

1. **`styles/tokens.css`**: متغيرات التصميم (ألوان، خطوط، مسافات، radius، ظلال).
   ```css
   :root { --color-brand-500: #f97316; --space-4: 1rem; }
   ```
   تغيير اللون هنا يغير الموقع كله.
2. **`styles/base.css`**: reset وتنسيق العناصر الأساسية وكلاسات عامة (`.page`, `.stack`, `.row`, `.sr-only`).
3. **`index.css`**: يستورد الخط والملفين السابقين، ويستورده `main.jsx`.
4. **CSS لكل مكون/صفحة**: مثل `Button.css`, `Courses.css`.
5. **CSS Modules**: ملفات `.module.css`.

### CSS العادي (global)

```js
import './Button.css'   // الكلاسات تصبح عامة في كل الموقع
```
لمنع تضارب الأسماء نستخدم تسمية **BEM**: `block__element--modifier`
مثل `.modal__dialog--lg`، `.btn--primary`، `.field--error`.

### CSS Modules

```js
import styles from './StudentFoodAnalyzer.module.css'
<div className={styles.page}>
```
Vite يحول `.page` إلى اسم فريد، فيبقى **محلياً (scoped)** ولا يتعارض مع `.page` العامة الموجودة في `base.css`. هذا أوضح مثال على فائدتها.

| ملف الـ Module | يستخدمه |
|---|---|
| `pages/admin/AdminDashboard.module.css` | `AdminDashboard`, `AdminDashboardCharts` |
| `pages/admin/AdminPageHeader.module.css` | `AdminPageHeader` |
| `pages/admin/ContactReviews.module.css` | `AdminMessages`, `AdminReviews`, `ModerationTable` |
| `pages/public/Contact.module.css` | `Contact` |
| `pages/student/StudentFoodAnalyzer.module.css` | `StudentFoodAnalyzer`, `StudentAnalysisHistory`, `FoodAnalysisResult` |

**`:global(...)`** داخل module للوصول لكلاس عام، مثل `.summary :global(.card__body)` لتعديل `Card` المشترك داخل الـ Dashboard فقط.

### ليش الطريقتين؟
- **CSS عادي:** للمكونات المشتركة والتصميم العام، والكلاسات التي نريد إعادة استخدامها (مثل `Courses.css` المستورد أيضاً في `Chefs` و `CourseDetails`).
- **Modules:** لصفحات مستقلة بأسماء بسيطة (`.page`, `.header`) بدون خوف من التضارب.

> الصراحة: المشروع **يخلط** الأسلوبين، وأغلبه CSS عادي. قد يكون السبب اختلاف أعضاء الفريق؛ لا يوجد توثيق يحدد قاعدة.

### Responsive
- Breakpoints: موبايل < 768px، تابلت ≥ 768px، ديسكتوب ≥ 1024px.
- متغيرات CSS **لا تعمل داخل media queries**.
- `AdminDashboard` وبعض صفحات الأدمن (`Badges`, `Categories`, `ChefApprovals`) تستخدم **container queries** (`container-type: inline-size`): يتكيف حسب عرض الحاوية لا الشاشة.

---

## 8. أسئلة متوقعة من المدرب

**1. ليش React؟**
مكونات قابلة لإعادة الاستخدام، Virtual DOM يحدث فقط ما تغير، ومنظومة مكتبات كبيرة.

**2. الفرق بين state و props؟**
props تأتي من الأب ولا يعدلها الابن. state داخلي للمكون وتغييره يعيد الرسم.

**3. متى Redux ومتى useState؟**
Redux للبيانات المشتركة (user, notifications). useState للمحلية (قيمة input، فتح modal). وصفحات مثل `Courses` تستخدم useState لأن بياناتها لا يحتاجها غيرها.

**4. الفرق بين useEffect و useLayoutEffect؟**
الثاني يعمل قبل رسم الشاشة، ونستخدمه لقياس الأبعاد.

**5. الفرق بين useMemo و useCallback؟**
useMemo يخزن **قيمة**، و useCallback يخزن **دالة**.

**6. الفرق بين useRef و useState؟**
تغيير ref لا يعيد الرسم.

**7. ليش cleanup في useEffect؟**
لمنع memory leaks: نلغي timers و listeners والطلبات.

**8. كيف تحمي الصفحات؟**
`ProtectedRoute` بالواجهة حسب الدور، والحماية الحقيقية في Laravel.

**9. وين الـ token وشو مخاطره؟**
في `localStorage` بالمفتاح `bechef_token`. سهل ويبقى بعد إغلاق المتصفح، لكنه معرض لـ **XSS**. البديل الأكثر أماناً `httpOnly cookie`.

**10. شو بصير لو انتهت صلاحية الـ token؟**
السيرفر يرجع 401، والـ interceptor يعمل `unauthorized()`، فيُمسح الـ state والـ localStorage ويتحول المستخدم لصفحة الدخول.

**11. شو هو الـ thunk؟**
دالة لعملية غير متزامنة، تنتج pending / fulfilled / rejected.

**12. ليش service منفصل عن slice؟**
فصل المسؤوليات، وسهولة الاختبار وإعادة الاستخدام.

**13. شو هو SPA؟**
صفحة HTML واحدة، والتنقل يتم بالـ JavaScript.

**14. الفرق بين `Link` و `<a>`؟**
`<a>` يعيد تحميل الصفحة (ويضيع Redux state)، و `Link` لا.

**15. الفرق بين `Link` و `NavLink`؟**
`NavLink` يعرف إذا كان رابطه هو النشط فيضيف كلاس `active`.

**16. ليش `key` في القوائم؟**
حتى يعرف React أي عنصر تغير أو حُذف.

**17. شو هو Controlled Component؟**
input قيمته من state وتتغير بـ `onChange`، مثل نموذج `Login`.

**18. ليش StrictMode؟**
وقت التطوير يشغل الـ effects مرتين ليكشف أخطاء الـ cleanup. لا يؤثر على الإنتاج.

**19. كيف ترفع صورة؟**
`ImageUpload` يتحقق من النوع والحجم ويعرض معاينة، والصفحة ترسلها بـ `FormData`. (التحقق الأساسي يبقى في السيرفر.)

**20. ليش `import.meta.env.VITE_API_URL`؟**
حتى نغير رابط الـ API حسب البيئة بدون تعديل الكود. Vite يكشف للمتصفح فقط المتغيرات التي تبدأ بـ `VITE_`، فلا نضع فيها أسراراً.

---

## 9. CORS

### شو هو؟
**CORS** = Cross-Origin Resource Sharing. المتصفح عنده قاعدة أمان اسمها **Same-Origin Policy**: كود JavaScript في موقع لا يقرأ رد من **origin** مختلف إلا إذا السيرفر سمح.

**Origin** = البروتوكول + الدومين + المنفذ. في مشروعنا:

| | العنوان |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend | `http://localhost:8000` |

المنفذ مختلف، إذن **origin مختلف**، ولازم CORS.

### إعداده: `backend/config/cors.php`

| الإعداد | القيمة | معناه |
|---|---|---|
| `paths` | `api/*`, `sanctum/csrf-cookie` | CORS يطبق على هذه المسارات فقط |
| `allowed_origins` | من `FRONTEND_URL` في `.env` | من المسموح له (`http://localhost:5173`) |
| `allowed_methods` | `*` | كل الـ methods |
| `allowed_headers` | `*` | كل الـ headers، ومنها `Authorization` |
| `supports_credentials` | `false` | لا نرسل cookies، نستخدم Bearer token |
| `max_age` | `0` | لا نطلب من المتصفح تخزين نتيجة الـ preflight |

Laravel يطبقه تلقائياً بـ middleware اسمه `HandleCors`.

### Preflight Request
قبل الطلبات "غير البسيطة" (فيها header `Authorization`، أو `Content-Type: application/json`، أو method مثل `PUT` / `PATCH` / `DELETE`) المتصفح يرسل أولاً طلب **`OPTIONS`** يسأل: "مسموح؟"

```
المتصفح → OPTIONS /api/login
           Origin: http://localhost:5173
           Access-Control-Request-Method: POST
           Access-Control-Request-Headers: content-type

السيرفر → 204 No Content
           Access-Control-Allow-Origin: http://localhost:5173
           Access-Control-Allow-Methods: POST
           Access-Control-Allow-Headers: content-type

المتصفح → الآن يرسل POST /api/login الحقيقي
```

(هذا الرد مأخوذ من السيرفر الشغال عندك.)

### أسئلة عن CORS
- **هل CORS يحمي الـ API؟** لا. هو حماية **يطبقها المتصفح** للمستخدم. Postman و curl لا يهتمون به. حماية الـ API تكون بالـ token والصلاحيات.
- **ظهر خطأ CORS، وين الحل؟** في الـ backend، وليس الـ frontend.
- **فخ مهم قبل العرض:** افتح الموقع على `http://localhost:5173` وليس `http://127.0.0.1:5173`. المتصفح يعتبرهما origin مختلفين، والسيرفر يسمح للأول فقط.

---

## 10. الـ Flow الكامل من Frontend إلى Backend

### المخطط

```
[React Component]
   │ dispatch(thunk)
[Thunk]  → pending
   │
[Service]  → axiosClient.post(...)
   │
[Request Interceptor]  → يضيف Authorization: Bearer <token>
   │
[المتصفح]  → preflight OPTIONS إذا لزم
   │            ~~~~~~~~ HTTP ~~~~~~~~
[Laravel: public/index.php]
   │
[HandleCors]
   │
[routes/api.php]  → يختار الـ Controller
   │
[middleware: auth:sanctum]  → 401 إذا الـ token خطأ
   │
[middleware: role:admin]    → 403 إذا الدور خطأ
   │
[Validation / FormRequest]  → 422 إذا البيانات خطأ
   │
[Controller]
   │
[Model (Eloquent)]  ↔  [MySQL]
   │
[Resource / response()->json()]
   │            ~~~~~~~~ JSON ~~~~~~~~
[Response Interceptor]  → 401؟ يعمل unauthorized()
   │
[Reducer]  → fulfilled أو rejected
   │
[useAppSelector] → المكون يعيد الرسم
```

### مثال 1: تسجيل الدخول (بدون token)

**Frontend**
1. `Login.jsx`: `e.preventDefault()` ثم `dispatch(login(form))`.
2. `authSlice`: الحالة `loading`.
3. `authService.login`: `axiosClient.post('/login', credentials)`.
4. الـ interceptor لا يجد token، فلا يضيف header.

**على الشبكة**
```http
POST http://localhost:8000/api/login
Content-Type: application/json
Accept: application/json

{ "email": "user@example.com", "password": "••••" }
```

**Backend**

5. `routes/api.php`:
   ```php
   Route::post('/login', [AuthController::class, 'login']);
   ```
6. `LoginRequest` يتحقق: `email` مطلوب وصيغته صحيحة، و `password` مطلوب. إذا فشل يرجع **422** ولا يدخل الـ Controller.
7. `AuthController::attemptLogin`:
   - يبحث: `User::where('email', ...)->first()`.
   - يقارن كلمة السر: `Hash::check(...)` (المخزنة **hash** وليست نص).
   - يمنع الأدمن من هذه البوابة، ويمنع الشيف الذي لم يُقبل طلبه.
   - ينشئ token: `$user->createToken('auth')->plainTextToken` (**Laravel Sanctum**).
8. الرد يمر على `UserResource` حتى **لا تخرج كلمة السر** أبداً.
   ```json
   { "token": "1|abc...", "user": { "id": 1, "name": "...", "role": "student" } }
   ```

**رجوعاً للـ Frontend**

9. `login.fulfilled`: `applyLogin` يخزن `user` و `token`.
10. `authListener` يحفظ الـ token في `localStorage`.
11. `Login` يرى `user` فيعمل `<Navigate to="/student">`.

### مثال 2: طلب محمي (الأدمن يعرض التصنيفات)

1. `CategoriesPage`: `useEffect(() => dispatch(fetchCategories(currentPage)), [dispatch, currentPage])`.
2. `categoriesService`: `axiosClient.get('/admin/categories', { params: { page } })`.
3. الـ interceptor يضيف `Authorization: Bearer 1|abc...`.
4. بسبب هذا الـ header يرسل المتصفح preflight أولاً.
5. `routes/api.php`:
   ```php
   Route::prefix('admin')->middleware(['auth:sanctum', 'role:admin'])->group(function () {
       Route::get('/categories', [CategoryController::class, 'index']);
   ```
6. `auth:sanctum` يبحث عن الـ token في قاعدة البيانات ويعرف المستخدم.
7. `EnsureUserHasRole` (اسمه المختصر `role`، معرف في `bootstrap/app.php`) يتأكد أن الدور `admin`.
8. `CategoryController::index`:
   ```php
   Category::withCount('courses')->latest()->paginate(5);
   ```
9. يرجع `{ categories: [...], pagination: { current_page, last_page, per_page, total } }`.
10. `fetchCategories.fulfilled` يخزنها، و `useAppSelector` يعيد رسم الجدول.

### شكل الأخطاء الموحد

معرف في `backend/bootstrap/app.php`، وكل أخطاء الـ API بنفس الشكل:

```json
{ "message": "...", "errors": { "email": ["..."] } }
```

| Status | معناه | ماذا يحدث بالواجهة |
|---|---|---|
| 200 / 201 / 204 | نجاح / تم الإنشاء / بدون محتوى | `fulfilled` |
| 401 | غير مسجل أو token خطأ | الـ interceptor يسجل الخروج |
| 403 | مسجل لكن لا يملك الصلاحية | رسالة خطأ |
| 404 | غير موجود | رسالة خطأ |
| 422 | فشل validation | رسالة تحت كل حقل |
| 429 | طلبات كثيرة (throttle) | رسالة خطأ |

`errors` يمتلئ فقط في 422، وغير ذلك كائن فارغ.

### رفع الملفات
لا يُرسل JSON بل `FormData` (نوعه `multipart/form-data`)، مثل `Register.jsx` و `CreateCourse.jsx` و `StudentFoodAnalyzer.jsx`. وفي Laravel يُخزن الملف وتُحفظ **مساراته** في قاعدة البيانات، و `storageUrl()` في `utils/url.js` تحول المسار لرابط كامل.

### مثال 3: تحليل صورة الطعام (سيرفر يكلم سيرفر)

```
React → POST /api/student/ai/analyze (FormData)
      → Laravel → OllamaFoodAnalyzer → Ollama (localhost:11434)
      ← JSON { is_food, dish_name, ingredients }
```

المتصفح لا يكلم Ollama مباشرة، فلا يوجد CORS بين Laravel و Ollama (CORS قيد على المتصفح فقط).

### أسئلة متوقعة
- **الفرق بين authentication و authorization؟** الأول "مين أنت؟" (401)، والثاني "شو مسموحلك؟" (403).
- **ليش Bearer token وليس cookies؟** الـ API مستقل عن الواجهة، ولا نحتاج CSRF token لأن المتصفح لا يرسل الـ Bearer token تلقائياً.
- **ليش validation في الطرفين؟** الـ frontend لراحة المستخدم، والـ backend للأمان، لأنه يمكن تجاوز الواجهة.
- **شو الـ middleware؟** طبقة يمر بها الطلب قبل الـ Controller، ويمكنها رفضه.

---

## نصيحة للمناقشة
افتح هذه الملفات بالترتيب وافهمها، فهي تغطي أغلب الأسئلة:
`main.jsx` ← `App.jsx` ← `AppRoutes.jsx` ← `ProtectedRoute.jsx` ← `store.js` ← `authSlice.js` ← `axiosClient.js` ← `Login.jsx`.
