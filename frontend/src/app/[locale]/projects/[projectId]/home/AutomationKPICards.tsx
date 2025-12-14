'use client';
import { Card, CardBody } from '@heroui/react';
import { Bot, AlertCircle } from 'lucide-react';

type Props = {
  automationPercentage: number;
  requiresUpdateCases: number;
  messages: {
    automationCoverage: string;
    testsRequiringUpdate: string;
  };
};

export default function AutomationKPICards({ automationPercentage, requiresUpdateCases, messages }: Props) {
  return (
    <div className="flex gap-4 mb-6">
      <Card className="flex-1">
        <CardBody className="flex flex-row items-center justify-between">
          <div>
            <p className="text-sm text-default-500">{messages.automationCoverage}</p>
            <p className="text-3xl font-bold mt-1">{automationPercentage}%</p>
          </div>
          <div className="p-3 bg-success-100 dark:bg-success-900/30 rounded-lg">
            <Bot size={24} className="text-success-600 dark:text-success-400" />
          </div>
        </CardBody>
      </Card>

      <Card className="flex-1">
        <CardBody className="flex flex-row items-center justify-between">
          <div>
            <p className="text-sm text-default-500">{messages.testsRequiringUpdate}</p>
            <p className="text-3xl font-bold mt-1">{requiresUpdateCases}</p>
          </div>
          <div className="p-3 bg-warning-100 dark:bg-warning-900/30 rounded-lg">
            <AlertCircle size={24} className="text-warning-600 dark:text-warning-400" />
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
