"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useText } from "@/components/Preferences";

export default function HomePage() {
  const t = useText();
  const [ageConfirmed, setAgeConfirmed] = useState(false);

  useEffect(() => {
    const fragment = new URLSearchParams(location.hash.slice(1));
    if (fragment.has("access_token") || fragment.has("error_description") || new URLSearchParams(location.search).has("code")) {
      location.replace("/me" + location.search + location.hash);
      return;
    }
    setAgeConfirmed(localStorage.getItem("ageConfirmed") === "true");
  }, []);

  function confirmAge() {
    localStorage.setItem("ageConfirmed", "true");
    setAgeConfirmed(true);
  }

  const types = [
    { href: "/checklist/rental", title: t("Түрээсийн гэрээ", "Rental agreement"), text: t("Барьцаа, түрээс, засвар болон гэрээ цуцлах нөхцөл.", "Deposit, rent, repairs and termination terms.") },
    { href: "/checklist/labor", title: t("Хөдөлмөрийн гэрээ", "Employment contract"), text: t("Цалин, ажлын цаг, илүү цаг болон ажлаас гарах нөхцөл.", "Pay, hours, overtime and termination terms.") },
  ];

  return (
    <main className="editorial-home">
      <section className="cover" aria-labelledby="cover-title">
        <div className="cover-plate">
          <p className="cover-category">{t("Гэрээний шинжилгээ", "Contract review")}</p>
          <div className="cover-art" aria-hidden="true">
            <img src="/lady-justice.webp" alt="" width="800" height="1200" fetchPriority="high" />
          </div>
          <h1 className="cover-title" id="cover-title" aria-label="Lease Lens">
            <span><span className="title-word">Lease</span></span><em><span className="title-word">Lens</span></em>
          </h1>
        </div>
        <div className="cover-action">
          <div className="cover-intro">
            <h2>{t("Зурахаасаа өмнө гэрээгээ уншъя.", "Before you sign.")}</h2>
            <p>{t("Түрээсийн болон хөдөлмөрийн гэрээний заалтыг шалгаж, ямар нөхцөлийг тодруулах хэрэгтэйг олж хараарай.", "Review your rental or employment contract and see which terms deserve a closer look.")}</p>
          </div>
          <div className="cover-controls">
            {ageConfirmed ? <>
              <Link className="ink-button" href="/check/new">{t("Гэрээ шалгах", "Check a contract")}<span aria-hidden="true">↗</span></Link>
              <Link className="quiet-link" href="#checklists">{t("Үнэгүй шалгах хуудас", "Free checklists")}</Link>
            </> : <>
              <button className="ink-button" onClick={confirmAge}>{t("Би 18 нас хүрсэн", "I am at least 18")}<span aria-hidden="true">→</span></button>
              <p className="age-note">{t("Үйлчилгээ 18 ба түүнээс дээш насныханд зориулагдсан.", "This service is for adults aged 18 and over.")}</p>
            </>}
          </div>
        </div>
      </section>
      {ageConfirmed && <>
        <section className="editorial-section" aria-labelledby="process-title">
          <h2 id="process-title">{t("Хэрхэн ажилладаг вэ?", "How it works")}</h2>
          <ol className="process-list">
            {[
              [t("Гэрээгээ оруулах", "Upload your contract"), t("PDF эсвэл Word баримтаа сонгоно.", "Choose your PDF or Word document.")],
              [t("Текстээ нягтлах", "Review the text"), t("Текстээ хянаж, асуултаа нэмнэ.", "Check the extracted text and add your question.")],
              [t("Тайлангаа унших", "Read your report"), t("AI-ийн тайлбар, эрсдэл болон санал болгосон өөрчлөлтийг харна.", "Read the AI findings, explanations and suggested changes.")],
            ].map(([title, desc], index) => <li key={index}><span className="step-index" aria-hidden="true">0{index + 1}</span><div><h3>{title}</h3><p>{desc}</p></div></li>)}
          </ol>
        </section>
        <section className="editorial-section" id="checklists" aria-labelledby="checklists-title">
          <h2 id="checklists-title">{t("Шалгах хуудас", "Free checklists")}</h2>
          <div className="checklist-list">{types.map(item => <Link key={item.href} href={item.href}><div><h3>{item.title}</h3><p>{item.text}</p></div><span aria-hidden="true">↗</span></Link>)}</div>
        </section>
      </>}
      <footer className="editorial-footer"><span>Lease <i>Lens</i></span><p>{t("Гэрээний шинжилгээ", "Contract review")}</p></footer>
    </main>
  );
}
