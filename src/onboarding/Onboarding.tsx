import { useState } from "react";

interface Step {
  readonly title: string;
  readonly description: string;
  readonly icon: string;
  readonly details: readonly string[];
}

const STEPS: readonly [Step, ...Step[]] = [
  {
    title: "カードミュート",
    icon: "\uD83D\uDD07",
    description: "記事カード上のボタンからミュートできます",
    details: [
      "記事カードにカーソルを合わせると、右上にミュートボタンが表示されます",
      "ボタンをクリックすると、ユーザーミュート or キーワードミュートを選択できます",
      "ミュート期間（1時間 / 1日 / 7日 / 30日 / 永久）も設定可能です",
    ],
  },
  {
    title: "右クリックミュート",
    icon: "\uD83D\uDDB1\uFE0F",
    description: "右クリックメニューからもミュートできます",
    details: [
      "ユーザーリンクを右クリック \u2192 「このユーザーをミュート」",
      "テキストを選択して右クリック \u2192 「\u201Cキーワード\u201D をキーワードミュート」",
      "note.com 上でのみ表示されるので、他のサイトには影響しません",
    ],
  },
  {
    title: "ポップアップ管理",
    icon: "\u2699\uFE0F",
    description: "ツールバーアイコンからミュートリストを管理",
    details: [
      "ミュートしたユーザー・キーワードの一覧を確認・編集できます",
      "一時ミュートの期間設定、フィルタロジック（AND/OR）の切り替えが可能です",
      "ミュートリストのインポート / エクスポートにも対応しています",
    ],
  },
];

export function Onboarding() {
  const [currentStep, setCurrentStep] = useState(0);
  const isLastStep = currentStep === STEPS.length;
  const currentStepData = STEPS[currentStep] ?? STEPS[0];

  return (
    <div className="min-h-screen bg-note-bg flex items-center justify-center p-6 dark:bg-gray-900">
      <div className="max-w-lg w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-note-text dark:text-gray-100">
            NoteMute へようこそ
          </h1>
          <p className="text-note-muted mt-2 dark:text-gray-400">
            note.com の記事をユーザー名・キーワードでミュート
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-xl shadow-lg p-8 dark:bg-gray-800">
          {!isLastStep ? (
            <StepContent
              step={currentStepData}
              stepNumber={currentStep + 1}
              totalSteps={STEPS.length}
            />
          ) : (
            <CompletionContent />
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between mt-8">
            {/* Step indicators */}
            <div className="flex gap-2">
              {STEPS.map((_, i) => (
                <button
                  key={`step-${STEPS[i]?.title ?? i}`}
                  type="button"
                  onClick={() => setCurrentStep(i)}
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    i === currentStep
                      ? "bg-note-green"
                      : i < currentStep
                        ? "bg-note-green/40"
                        : "bg-gray-300 dark:bg-gray-600"
                  }`}
                  aria-label={`ステップ ${i + 1}`}
                />
              ))}
            </div>

            {/* Buttons */}
            <div className="flex gap-3">
              {currentStep > 0 && !isLastStep && (
                <button
                  type="button"
                  onClick={() => setCurrentStep((s) => s - 1)}
                  className="px-4 py-2 text-sm text-note-muted hover:text-note-text transition-colors dark:text-gray-400 dark:hover:text-gray-200"
                >
                  戻る
                </button>
              )}
              {!isLastStep ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep((s) => s + 1)}
                  className="px-5 py-2 text-sm font-medium text-white bg-note-green rounded-lg hover:bg-note-green/90 transition-colors"
                >
                  {currentStep === STEPS.length - 1 ? "完了" : "次へ"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    chrome.tabs.create({ url: "https://note.com" });
                  }}
                  className="px-5 py-2 text-sm font-medium text-white bg-note-green rounded-lg hover:bg-note-green/90 transition-colors"
                >
                  note.com を開く
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StepContent({
  step,
  stepNumber,
  totalSteps,
}: {
  step: Step;
  stepNumber: number;
  totalSteps: number;
}) {
  return (
    <>
      <div className="text-xs text-note-muted mb-4 dark:text-gray-500">
        ステップ {stepNumber} / {totalSteps}
      </div>

      <div className="text-center mb-6">
        <span className="text-5xl" role="img" aria-hidden="true">
          {step.icon}
        </span>
      </div>

      <h2 className="text-lg font-bold text-note-text mb-2 dark:text-gray-100">
        {step.title}
      </h2>
      <p className="text-sm text-note-muted mb-4 dark:text-gray-400">
        {step.description}
      </p>

      <ul className="space-y-3">
        {step.details.map((detail) => (
          <li
            key={detail}
            className="flex items-start gap-2 text-sm text-note-text dark:text-gray-300"
          >
            <span className="text-note-green mt-0.5 shrink-0">{"\u2713"}</span>
            <span>{detail}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function CompletionContent() {
  return (
    <div className="text-center py-4">
      <span className="text-5xl" role="img" aria-hidden="true">
        {"\uD83C\uDF89"}
      </span>
      <h2 className="text-lg font-bold text-note-text mt-4 mb-2 dark:text-gray-100">
        準備完了！
      </h2>
      <p className="text-sm text-note-muted dark:text-gray-400">
        NoteMute のセットアップが完了しました。
        <br />
        note.com を開いて使ってみましょう。
      </p>
    </div>
  );
}
