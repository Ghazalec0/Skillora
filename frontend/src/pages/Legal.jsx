import { Link } from "react-router-dom";
import { useLang } from "../context/LangContext";

// Terms of use and privacy policy. One page component, two routes: /terms and /privacy.
const TEXT = {
  terms: {
    en: {
      title: "Terms of Use",
      intro: "By creating an account on Skillora you agree to these terms. Please read them before you hire a talent or offer your skills.",
      sections: [
        ["1. Your account", "You must give correct information when you sign up and keep your password private. You are responsible for everything that happens through your account. One person may not use another person's account."],
        ["2. Hiring and working", "Clients post jobs or order services, and talents send proposals or publish services. Both sides must describe the work, the price and the delivery time honestly. All communication, agreement and payment between a client and a talent who met through Skillora must stay inside the platform. If a talent or freelancer agrees or deals with a Skillora client outside the platform, Skillora may ban their account, and the same applies to a client who asks for it."],
        ["3. Payments and escrow", "When a client pays, the money is held by Skillora in escrow and is not released to the talent until the client confirms receiving the work. The first payment is a deposit of at least 25% of the price. Skillora keeps a commission from the talent's earnings, shown clearly before a proposal is sent."],
        ["4. Delivery and revisions", "The talent must deliver the agreed work on time. If the delivery does not match the brief, the client may ask for a revision through the order page instead of confirming receipt."],
        ["5. Disputes", "If the two sides cannot agree, either side may open a dispute. Skillora reviews the order, the messages and the delivered files, then decides to release the money, refund the client, or split it. The decision is final inside the platform."],
        ["6. Talent verification", "To work as a talent you send a join request with your full name, phone number and a photo of your face next to your ID card. This photo is private, only admins can see it, and it is used only to verify your identity. Skillora may approve or reject the request and will tell you the reason if it is rejected."],
        ["7. Prohibited behaviour", "Fraud, fake accounts, stolen work, abusive messages, asking for payment outside Skillora, and posting illegal services are prohibited. Skillora may ban an account that breaks these rules, permanently or for a period, and hide its posts."],
        ["8. Changes", "Skillora may update these terms. Continuing to use the site after an update means you accept the new terms."],
      ],
    },
    ar: {
      title: "شروط الاستخدام",
      intro: "بإنشاء حساب على منصة سكيلورا فإنك توافق على هذه الشروط. يرجى قراءتها قبل توظيف صاحب مهارة أو عرض مهاراتك.",
      sections: [
        ["1. حسابك", "يجب إدخال بيانات صحيحة عند التسجيل، والحفاظ على سرية كلمة المرور. أنت مسؤول عن كل ما يحدث من خلال حسابك، ولا يجوز لأي شخص استخدام حساب شخص آخر."],
        ["2. التوظيف والعمل", "ينشر العملاء طلبات العمل أو يطلبون الخدمات، ويرسل أصحاب المهارات عروضهم أو ينشرون خدماتهم. يجب على الطرفين وصف العمل والسعر وموعد التسليم بصدق. كما يجب أن يظل كل تواصل واتفاق ودفع بين العميل وصاحب المهارة اللذين تعارفا من خلال سكيلورا داخل المنصة. وإذا اتفق صاحب المهارة أو المستقل مع أحد عملاء المنصة أو تعامل معه خارجها، يحق لسكيلورا حظر حسابه، وينطبق الحكم نفسه على العميل الذي يطلب ذلك."],
        ["3. الدفع والضمان", "عندما يدفع العميل، يُحتجز المبلغ لدى سكيلورا في الضمان، ولا يُحرَّر لصاحب المهارة إلا بعد تأكيد العميل استلام العمل. الدفعة الأولى مقدم لا يقل عن 25% من السعر. وتقتطع سكيلورا عمولة من أرباح صاحب المهارة، تظهر بوضوح قبل إرسال العرض."],
        ["4. التسليم والتعديلات", "يجب على صاحب المهارة تسليم العمل المتفق عليه في موعده. وإذا لم يطابق التسليم المطلوب، يجوز للعميل طلب تعديل من صفحة الطلب بدلًا من تأكيد الاستلام."],
        ["5. النزاعات", "إذا لم يتفق الطرفان، يجوز لأي منهما فتح نزاع. تراجع سكيلورا الطلب والرسائل والملفات المسلمة، ثم تقرر تحرير المبلغ أو رده إلى العميل أو تقسيمه بين الطرفين. ويكون القرار نهائيًا داخل المنصة."],
        ["6. توثيق أصحاب المهارات", "للعمل كصاحب مهارة، ترسل طلب انضمام يتضمن اسمك بالكامل ورقم هاتفك وصورة لوجهك بجانب بطاقة الهوية. هذه الصورة خاصة، لا يراها إلا المشرفون، وتُستخدم للتحقق من هويتك فقط. ويجوز لسكيلورا قبول الطلب أو رفضه، وإذا رُفض سيتم إخبارك بالسبب."],
        ["7. السلوكيات المحظورة", "يُحظر الاحتيال، والحسابات الوهمية، والأعمال المسروقة، والرسائل المسيئة، وطلب الدفع خارج سكيلورا، ونشر خدمات غير قانونية. ويجوز لسكيلورا حظر الحساب المخالف نهائيًا أو لمدة محددة، وإخفاء منشوراته."],
        ["8. التعديلات", "يجوز لسكيلورا تحديث هذه الشروط. واستمرارك في استخدام الموقع بعد التحديث يعني موافقتك على الشروط الجديدة."],
      ],
    },
  },
  privacy: {
    en: {
      title: "Privacy Policy",
      intro: "This policy explains what data Skillora collects, why, and who can see it.",
      sections: [
        ["1. Data we collect", "Your name, email and password (stored encrypted), your phone number and city if you add them, the jobs, services, proposals, orders and messages you create, and payment records. Talents also send a private verification photo with their join request."],
        ["2. Why we collect it", "To create your account, connect clients with talents, hold payments in escrow, verify talent identity, prevent fraud, and send you important emails such as verification codes and application decisions."],
        ["3. Who can see your data", "Your name, profile and posts are public on the site. Your email, phone number and verification photo are never shown publicly. The verification photo and extra files are visible to admins only. Payment card details are handled by the payment provider and are never stored on Skillora."],
        ["4. Cookies and local storage", "We use cookies and local storage to keep you logged in and to remember your language and theme choices."],
        ["5. Sharing", "We do not sell your data. We share only what is needed with the services that run the site, such as hosting, email delivery, file storage and payment providers."],
        ["6. Keeping and deleting data", "We keep your data while your account exists. If your account is deleted, your posts are hidden and you cannot log in, but order and payment records are kept because they are money history."],
        ["7. Your rights", "You may ask to see, correct or delete your personal data by opening a support ticket from your account."],
      ],
    },
    ar: {
      title: "سياسة الخصوصية",
      intro: "توضح هذه السياسة البيانات التي تجمعها سكيلورا، وسبب جمعها، ومن يستطيع الاطلاع عليها.",
      sections: [
        ["1. البيانات التي نجمعها", "اسمك وبريدك الإلكتروني وكلمة المرور (محفوظة مشفرة)، ورقم هاتفك ومدينتك إذا أضفتهما، وطلبات العمل والخدمات والعروض والطلبات والرسائل التي تنشئها، وسجلات الدفع. كما يرسل أصحاب المهارات صورة توثيق خاصة مع طلب الانضمام."],
        ["2. سبب جمع البيانات", "لإنشاء حسابك، والربط بين العملاء وأصحاب المهارات، واحتجاز المدفوعات في الضمان، والتحقق من هوية أصحاب المهارات، ومنع الاحتيال، وإرسال رسائل مهمة إليك مثل رموز التأكيد وقرارات طلبات الانضمام."],
        ["3. من يستطيع الاطلاع على بياناتك", "اسمك وملفك الشخصي ومنشوراتك ظاهرة على الموقع. أما بريدك الإلكتروني ورقم هاتفك وصورة التوثيق فلا تظهر للعامة أبدًا. وصورة التوثيق والملفات الإضافية لا يراها إلا المشرفون. وبيانات بطاقة الدفع تتعامل معها شركة الدفع ولا تُحفظ على سكيلورا أبدًا."],
        ["4. ملفات تعريف الارتباط والتخزين المحلي", "نستخدم ملفات تعريف الارتباط والتخزين المحلي لإبقائك مسجلًا للدخول، وتذكر اختياراتك للغة والمظهر."],
        ["5. المشاركة", "لا نبيع بياناتك. ونشارك فقط ما يلزم مع الخدمات التي تشغّل الموقع، مثل الاستضافة وإرسال البريد وتخزين الملفات وشركات الدفع."],
        ["6. حفظ البيانات وحذفها", "نحتفظ ببياناتك طالما حسابك موجود. وإذا حُذف حسابك، تُخفى منشوراتك ولا تستطيع تسجيل الدخول، لكن سجلات الطلبات والدفع تبقى لأنها سجل مالي."],
        ["7. حقوقك", "يجوز لك طلب الاطلاع على بياناتك الشخصية أو تصحيحها أو حذفها، عن طريق فتح تذكرة دعم من حسابك."],
      ],
    },
  },
};

export function Terms() { return <Legal kind="terms" />; }
export function Privacy() { return <Legal kind="privacy" />; }

function Legal({ kind }) {
  const { ar } = useLang(), page = TEXT[kind][ar ? "ar" : "en"];
  return (
    <div className="frm bx" style={{ maxWidth: 760, margin: "0 auto", lineHeight: 1.9 }}>
      <h1>{page.title}</h1>
      <p className="mute" style={{ margin: 0 }}>{page.intro}</p>
      {page.sections.map(([head, body]) => (
        <section key={head}>
          <h2 style={{ fontSize: "1.05rem", margin: "18px 0 4px" }}>{head}</h2>
          <p style={{ margin: 0 }}>{body}</p>
        </section>
      ))}
      <p style={{ marginTop: 24 }}>
        <Link className="lnk" to={kind === "terms" ? "/privacy" : "/terms"}>{kind === "terms" ? (ar ? "سياسة الخصوصية" : "Privacy Policy") : (ar ? "شروط الاستخدام" : "Terms of Use")}</Link>
      </p>
    </div>
  );
}