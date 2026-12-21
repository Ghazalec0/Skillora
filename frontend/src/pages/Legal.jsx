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
        ["2. Hiring and working", "Clients post jobs or order services. Talents send proposals or publish services. Both sides must describe the work, the price and the delivery time honestly, and must not agree outside Skillora to avoid the platform fees."],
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
      intro: "بإنشاء حساب على سكيلورا أنت توافق على الشروط دي. اقرأها قبل ما توظّف صاحب مهارة أو تعرض مهارتك.",
      sections: [
        ["1. حسابك", "لازم تدخل بيانات صحيحة وقت التسجيل وتحافظ على كلمة المرور سرية. أنت مسؤول عن كل اللي بيحصل من خلال حسابك، وممنوع أي شخص يستخدم حساب شخص تاني."],
        ["2. التوظيف والشغل", "العملاء بينشروا شغلانات أو بيطلبوا خدمات، وأصحاب المهارات بيبعتوا عروض أو بينشروا خدماتهم. الطرفين لازم يوصفوا الشغل والسعر ووقت التسليم بصدق، وممنوع الاتفاق بره سكيلورا للهروب من رسوم المنصة."],
        ["3. الدفع والضمان", "لما العميل يدفع، الفلوس بتتحجز عند سكيلورا في الضمان ومبتوصلش لصاحب المهارة غير لما العميل يؤكد الاستلام. أول دفعة مقدم لا يقل عن 25% من السعر. وسكيلورا بتاخد عمولة من أرباح صاحب المهارة، وبتظهر بوضوح قبل إرسال العرض."],
        ["4. التسليم والتعديلات", "صاحب المهارة لازم يسلّم الشغل المتفق عليه في وقته. ولو التسليم مش مطابق للمطلوب، العميل يقدر يطلب تعديل من صفحة الطلب بدل ما يؤكد الاستلام."],
        ["5. النزاعات", "لو الطرفين معرفوش يتفقوا، أي طرف يقدر يفتح نزاع. سكيلورا بتراجع الطلب والرسايل والملفات المسلمة، وبعدين تقرر تحرير الفلوس أو ردها للعميل أو تقسيمها. والقرار نهائي داخل المنصة."],
        ["6. توثيق أصحاب المهارات", "عشان تشتغل كصاحب مهارة بتبعت طلب انضمام فيه اسمك بالكامل ورقم موبايلك وصورة وشك جنب بطاقتك. الصورة دي خاصة، الأدمن بس اللي يقدر يشوفها، وبتستخدم للتحقق من هويتك فقط. وسكيلورا ممكن تقبل الطلب أو ترفضه، ولو اترفض هنقولك السبب."],
        ["7. سلوكيات ممنوعة", "النصب، والحسابات الوهمية، والشغل المسروق، والرسايل المسيئة، وطلب الدفع بره سكيلورا، ونشر خدمات غير قانونية، كل ده ممنوع. وسكيلورا ممكن تحظر الحساب المخالف نهائيًا أو لفترة، وتخفي منشوراته."],
        ["8. التعديلات", "سكيلورا ممكن تحدّث الشروط دي. واستمرارك في استخدام الموقع بعد التحديث معناه موافقتك على الشروط الجديدة."],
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
      intro: "السياسة دي بتشرح سكيلورا بتجمع بيانات إيه، وليه، ومين يقدر يشوفها.",
      sections: [
        ["1. البيانات اللي بنجمعها", "اسمك وبريدك وكلمة المرور (محفوظة مشفرة)، ورقم موبايلك ومدينتك لو ضفتهم، والشغلانات والخدمات والعروض والطلبات والرسايل اللي بتنشئها، وسجلات الدفع. وأصحاب المهارات بيبعتوا كمان صورة توثيق خاصة مع طلب الانضمام."],
        ["2. بنجمعها ليه", "عشان ننشئ حسابك، ونوصّل العملاء بأصحاب المهارات، ونحجز الدفعات في الضمان، ونتحقق من هوية أصحاب المهارات، ونمنع النصب، ونبعتلك إيميلات مهمة زي أكواد التأكيد وقرارات طلبات الانضمام."],
        ["3. مين يقدر يشوف بياناتك", "اسمك وبروفايلك ومنشوراتك ظاهرة على الموقع. بريدك ورقم موبايلك وصورة التوثيق عمرهم ما بيظهروا للعامة. صورة التوثيق والملفات الإضافية الأدمن بس اللي يقدر يشوفها. وبيانات كارت الدفع بتتعامل معاها شركة الدفع ومبتتحفظش على سكيلورا أبدًا."],
        ["4. الكوكيز والتخزين المحلي", "بنستخدم الكوكيز والتخزين المحلي عشان تفضل مسجل دخول، ونفتكر اختياراتك للغة والمظهر."],
        ["5. المشاركة", "إحنا مبنبيعش بياناتك. وبنشارك بس اللي لازم مع الخدمات اللي بتشغّل الموقع، زي الاستضافة وإرسال الإيميل وتخزين الملفات وشركات الدفع."],
        ["6. حفظ البيانات وحذفها", "بنحتفظ ببياناتك طول ما حسابك موجود. ولو حسابك اتحذف، منشوراتك بتتخفى ومبتقدرش تسجل دخول، بس سجلات الطلبات والدفع بتفضل لأنها تاريخ فلوس."],
        ["7. حقوقك", "تقدر تطلب تشوف بياناتك الشخصية أو تصححها أو تحذفها عن طريق فتح تذكرة دعم من حسابك."],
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