import React, { useRef, useState } from "react";
import { FaEnvelope } from "react-icons/fa";
import emailjs from "@emailjs/browser";
import Layout from "../components/layout";
import Button from "../components/button";
import { INPUT_CLASS, TextField } from "../components/forms";
import { Panel } from "../components/ui";
import { showError, showSuccess } from "../utils/verify";

export default function Contact() {
  const form = useRef(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    const serviceId = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID;
    const templateId = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID;
    const publicKey = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;
    if (!serviceId || !templateId || !publicKey) {
      showError("The contact form is not set up here. Please email admin@muselab.app.");
      return;
    }
    setBusy(true);
    try {
      await emailjs.sendForm(serviceId, templateId, form.current, { publicKey });
      showSuccess("Message sent!");
      setSent(true);
    } catch {
      showError("Message failed to send. Please email admin@muselab.app instead.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Contact">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center min-h-[60vh]">
        <div className="flex flex-col gap-4 text-center lg:text-left">
          <h1 className="text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-black text-white">
            Contact Us
          </h1>
          <p className="text-lg md:text-xl xl:text-2xl text-white">
            Fill in your <b className="text-amber-300">information</b> and{" "}
            <b className="text-green-400">message</b>, and we&apos;ll{" "}
            <b className="text-fuchsia-400">get back to you</b>.
          </p>
          <p className="text-lg md:text-xl xl:text-2xl text-white">Or, email us at:</p>
          <a
            href="mailto:admin@muselab.app"
            className="self-center lg:self-start inline-flex items-center gap-3 text-lg md:text-xl xl:text-2xl text-white font-medium hover:text-teal-400/80 duration-300 ease-in-out rounded-md focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
          >
            <FaEnvelope aria-hidden="true" /> admin@muselab.app
          </a>
        </div>
        <Panel>
          <form className="flex flex-col gap-4" onSubmit={onSubmit} ref={form}>
            <TextField label="Name" name="name" autoComplete="name" disabled={sent} required />
            <TextField
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              disabled={sent}
              required
            />
            <TextField label="Subject" name="subject" disabled={sent} required />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="contact-message" className="text-sm font-bold text-white/70">
                Message
              </label>
              <textarea
                id="contact-message"
                name="message"
                rows={6}
                disabled={sent}
                required
                className={`${INPUT_CLASS} h-auto py-3 resize-y`}
              />
            </div>
            <Button type="submit" disabled={sent} loading={busy} className="w-full mt-2">
              {sent ? "Message sent!" : "Send message"}
            </Button>
          </form>
        </Panel>
      </div>
    </Layout>
  );
}
