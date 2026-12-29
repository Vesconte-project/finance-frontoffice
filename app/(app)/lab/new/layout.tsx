import PreparedLink from '@/components/model-lab/PreparedLink'
import { openFeatures } from '@/lib/surface-access'

/**
 * Above the composer in each of its states, its loading shape included: a prepared test leaves the
 * address where the feature is open to the reader.
 */
export default async function NewThesisLayout({ children }: { children: React.ReactNode }) {
  const open = await openFeatures(['model_lab.prepared_tests'])
  return (
    <>
      {open.has('model_lab.prepared_tests') ? <PreparedLink /> : null}
      {children}
    </>
  )
}
