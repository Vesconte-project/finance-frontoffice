import StatePrompt from '@/components/ui/StatePrompt'
import RetryButton from '@/components/ui/RetryButton'

/** The evidence read failed: the header and tabs stay, the tab body is this inline state. */
export default function EvidenceRetry() {
  return (
    <StatePrompt
      id="lab.thesis.evidence-failed"
      actions={(copy) => <RetryButton variant="secondary" feedback={false} analyticsId="model-lab-evidence-retry">{copy.primary}</RetryButton>}
    />
  )
}
