import { NonIdealState } from '@blueprintjs/core'
import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidCatch(error: unknown) {
    console.error('Table crashed', error)
  }

  override render() {
    if (this.state.failed) {
      return <NonIdealState title="Something went wrong" description="Reload the page to try again." />
    }
    return this.props.children
  }
}
