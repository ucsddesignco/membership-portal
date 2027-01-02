// src/app/privacy/page.tsx
import BackLink from './BackLink'

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-black px-6 pt-6 pb-16 text-white">
      <div className="mx-auto flex max-w-[600px] flex-col">
        <BackLink />
        <h1 className="mt-6 text-2xl font-extrabold">Privacy Policy</h1>
        <p className="mt-2 text-sm text-neutral-400">Last updated: Jan 2, 2027</p>

        <div className="mt-8 flex flex-col gap-6 text-sm leading-relaxed text-neutral-300">
          <section>
            <h2 className="text-base font-bold text-white">What we collect</h2>
            <p className="mt-2">
              When you sign in with your UCSD Google account, we collect your name and
              @ucsd.edu email address. When you check in to a club event, we record which
              event you attended and the points awarded. If you send feedback on an event, we
              store your rating, your written answers, and whether you would come to a similar
              event. Your answers are saved without your name. Separately, we record that you
              sent feedback for that event, to give you points.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-white">Why we collect it</h2>
            <p className="mt-2">
              This information is used solely to track attendance and points for DesignCo events, to display your point total back to you when you log in, and to improve future events.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-white">Who can see feedback</h2>
            <p className="mt-2">
              DesignCo admins and the people who manage our database can read feedback
              answers, and we may discuss them at board meetings. Admins see an event&apos;s
              answers only after 3 people have responded. An answer may still identify you
              through what you write, or when an event has few responses. Someone with full
              access to our database can read answers sooner, and may be able to work out who
              wrote them.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-white">Where it&apos;s stored</h2>
            <p className="mt-2">
              Your data is stored securely using Supabase, a hosted database provider. We
              do not sell or share your information with third parties, and it is not
              used for advertising.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-white">Access restriction</h2>
            <p className="mt-2">
              Sign-in is restricted to @ucsd.edu Google accounts.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-white">Questions</h2>
            <p className="mt-2">
              If you have questions about this policy or want your data removed, contact
              us at designatucsd@gmail.com. If we remove your data, we delete the record that
              you sent feedback. Your answers stay, because they are not saved with your name.
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}