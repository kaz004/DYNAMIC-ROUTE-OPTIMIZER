import PropTypes from 'prop-types'

/** Shown in place of the app until its keys are set. */
export default function Setup({ missing }) {
  return (
    <main className="min-h-screen bg-stone-100 px-5 py-16 text-stone-900">
      <div className="mx-auto max-w-xl">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Dynamic Route Optimizer needs its keys</h1>
        <p className="mt-4 text-lg text-stone-600">
          The app compares delivery routes by time, distance and emissions. It uses Google Maps and Firebase, so add
          these keys before the first run.
        </p>
        <ol className="mt-8 list-decimal space-y-3 pl-5">
          <li>
            Copy <code className="rounded bg-stone-200 px-1.5 py-0.5 text-sm">frontend/.env.example</code> to{' '}
            <code className="rounded bg-stone-200 px-1.5 py-0.5 text-sm">frontend/.env.local</code>
          </li>
          <li>Fill in the missing values listed below</li>
          <li>Restart the development server</li>
        </ol>
        <h2 className="mt-10 font-medium">Missing now</h2>
        <ul className="mt-3 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
          {missing.map((name) => (
            <li key={name} className="break-all px-4 py-3 font-mono text-sm">{name}</li>
          ))}
        </ul>
      </div>
    </main>
  )
}

Setup.propTypes = { missing: PropTypes.arrayOf(PropTypes.string).isRequired }
