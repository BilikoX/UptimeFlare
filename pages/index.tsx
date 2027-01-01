import Head from 'next/head'

import { Inter } from 'next/font/google'
import { MonitorTarget } from '@/types/config'
import { maintenances, pageConfig } from '@/uptime.config'
import OverallStatus from '@/components/OverallStatus'
import Header from '@/components/Header'
import MonitorList from '@/components/MonitorList'
import { Center, Text, useComputedColorScheme } from '@mantine/core'
import MonitorDetail from '@/components/MonitorDetail'
import Footer from '@/components/Footer'
import { useTranslation } from 'react-i18next'
import { CompactedMonitorStateWrapper, getFromStore } from '@/worker/src/store'

export const runtime = 'experimental-edge'
const inter = Inter({ subsets: ['latin'] })

export default function Home({
  compactedStateStr,
  monitors,
}: {
  compactedStateStr: string
  monitors: MonitorTarget[]
  tooltip?: string
  statusPageLink?: string
}) {
  const { t } = useTranslation('common')
  const scheme = useComputedColorScheme('light')
  let state = new CompactedMonitorStateWrapper(compactedStateStr).uncompact()

  // Specify monitorId in URL hash to view a specific monitor (can be used in iframe)
  const monitorId = window.location.hash.substring(1)
  if (monitorId) {
    const monitor = monitors.find((monitor) => monitor.id === monitorId)
    if (!monitor || !state) {
      return <Text fw={700}>{t('Monitor not found', { id: monitorId })}</Text>
    }
    // Embed theme: follow the host page through CSS `color-scheme` (inherited by the iframe).
    // Optional query overrides, each accepts "light,dark" hex values, e.g. ?line=525252,d4d4d4
    const q = new URLSearchParams(window.location.search)
    const pick = (name: string, light: string, dark: string) => {
      const [l, d = l] = (q.get(name) || `${light},${dark}`).split(',')
      return scheme === 'dark' ? d : l
    }
    const chartColors = {
      line: pick('line', '#525252', '#d4d4d4'),
      text: pick('muted', '#6b6b6b', '#8f8f8f'),
      grid: pick('grid', '#efefef', '#262626'),
    }
    const fg = pick('fg', '#171717', '#ededed')
    const muted = pick('muted', '#6b6b6b', '#8f8f8f')
    return (
      <>
        {/* Embed mode: transparent page + host palette (defaults match biliko.net) */}
        <style>{`
          html, body { background: transparent !important; }
          :root {
            --mantine-color-text: ${fg} !important;
            --mantine-color-dimmed: ${muted} !important;
          }
          body { color: var(--mantine-color-text); }
        `}</style>
        {/* Fill the iframe box (e.g. a 16:9 parent frame) instead of a fixed 222px card */}
        <div
          style={{
            maxWidth: '810px',
            height: '100vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <MonitorDetail monitor={monitor} state={state} chartColors={chartColors} chartFill />
        </div>
      </>
    )
  }

  return (
    <>
      <Head>
        <title>{pageConfig.title}</title>
        <link rel="icon" href={pageConfig.favicon ?? '/favicon.png'} />
      </Head>

      <main className={inter.className}>
        <Header />

        {state.lastUpdate === 0 ? (
          <Center>
            <Text fw={700}>{t('Monitor State not defined')}</Text>
          </Center>
        ) : (
          <div>
            <OverallStatus state={state} monitors={monitors} maintenances={maintenances} />
            <MonitorList monitors={monitors} state={state} />
          </div>
        )}

        <Footer />
      </main>
    </>
  )
}

export async function getServerSideProps() {
  const { workerConfig } = await import('@/uptime.config')
  // Read state as string from storage, to avoid hitting server-side cpu time limit
  const compactedStateStr = await getFromStore(process.env as any, 'state')

  // Only present these values to client
  const monitors = workerConfig.monitors.map((monitor) => {
    return {
      id: monitor.id,
      name: monitor.name,
      // @ts-ignore
      tooltip: monitor?.tooltip,
      // @ts-ignore
      statusPageLink: monitor?.statusPageLink,
      // @ts-ignore
      hideLatencyChart: monitor?.hideLatencyChart,
    }
  })

  return { props: { compactedStateStr, monitors } }
}
