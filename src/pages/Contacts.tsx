
import { useState, type FormEvent } from "react";
import "../styles/Contacts.css";

export default function Contacts() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const subject = encodeURIComponent("Contact Message");
    const body = encodeURIComponent(
      `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`
    );

    window.location.href =
      `mailto:info@yourbrand.com?subject=${subject}&body=${body}`;
  };

  return (
    <main className="contacts-page">
      <section className="contacts-content">
        <h1 className="contacts-title">Stay tuned</h1>

        <div className="contacts-details">
          <div className="contacts-item">
            <h2>General Inquiries</h2>
            <a href="mailto:info@yourbrand.com">
              info@yourbrand.com
            </a>
          </div>

          <div className="contacts-item">
            <h2>Customer Support</h2>
            <a href="mailto:support@yourbrand.com">
              support@yourbrand.com
            </a>
          </div>

          <div className="contacts-item">
            <h2>Phone</h2>
            <a href="tel:+10000000000">
              +1 (000) 000-0000
            </a>
          </div>
        </div>

        <section className="contacts-form-section">
          <h2 className="contacts-section-title">
            SEND US A MESSAGE
          </h2>

          <form className="contacts-form" onSubmit={handleSubmit}>
            <label htmlFor="contact-name">Your name</label>
            <input
              id="contact-name"
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={100}
            />

            <label htmlFor="contact-email">Email</label>
            <input
              id="contact-email"
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              maxLength={254}
            />

            <label htmlFor="contact-message">Message</label>
            <textarea
              id="contact-message"
              placeholder="Tell us how we can help."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              required
              maxLength={3000}
            />

            <button type="submit">SEND MESSAGE</button>
          </form>
        </section>

        <section className="contacts-social-section">
          <h2 className="contacts-section-title">
            FOLLOW OUR SOUND
          </h2>

          <p className="contacts-description">
            Stay tuned with new guitars, behind-the-scenes content,
            artist stories, and upcoming releases.
          </p>

          <nav className="contacts-socials" aria-label="Social media">
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
            <span>·</span>
            <a href="https://youtube.com" target="_blank" rel="noopener noreferrer">
              YouTube
            </a>
            <span>·</span>
            <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer">
              TikTok
            </a>
          </nav>
        </section>
      </section>
    </main>
  );
}
