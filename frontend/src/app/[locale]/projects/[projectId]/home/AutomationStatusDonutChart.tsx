import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { automationStatus } from '@/config/selection';
import { AutomationStatusMessages } from '@/types/automationStatus';
import { CaseAutomationStatusCountType, ChartDataType } from '@/types/chart';
const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

type Props = {
  automationStatusCounts: CaseAutomationStatusCountType[];
  automationStatusMessages: AutomationStatusMessages;
  theme: string | undefined;
};

export default function AutomationStatusDonutChart({ automationStatusCounts, automationStatusMessages, theme }: Props) {
  const [chartData, setChartData] = useState<ChartDataType>({
    series: [],
    options: {
      labels: [],
      colors: [],
    },
  });

  useEffect(() => {
    const updateChartDate = () => {
      if (automationStatusCounts) {
        const series = automationStatus.map((entry, index) => {
          const found = automationStatusCounts.find((itr) => itr.automationStatus === index);
          return found ? found.count : 0;
        });

        const labels = automationStatus.map((entry) => automationStatusMessages[entry.uid]);
        const colors = automationStatus.map((entry) => entry.chartColor || '#000');
        const legend = {
          labels: {
            colors: automationStatus.map(() => {
              if (theme === 'light') {
                return 'black';
              } else {
                return 'white';
              }
            }),
          },
        };

        setChartData({
          series,
          options: { labels, colors, legend },
        });
      }
    };

    updateChartDate();
  }, [automationStatusCounts, theme, automationStatusMessages]);

  return <Chart options={chartData.options} series={chartData.series} type="donut" width={'100%'} height={'100%'} />;
}
