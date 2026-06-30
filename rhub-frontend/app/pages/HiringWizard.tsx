'use client';

import React, { useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { useCreateRequisition } from '@/hooks/useRequisition';
import { mockRequisition } from '@/data/mockData';

export default function HiringWizard() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [formData, setFormData] = useState({
    jobTitle: '',
    department: '',
    level: '',
    urgency: 'medium' as const,
  });
  const { mutate: createRequisition, loading: submitting, error: submitError, data: createdRequisition } = useCreateRequisition();

  const handleInputChange = (field: string, value: string) => {
    setFormData({ ...formData, [field]: value });
  };

  const handleNext = async () => {
    if (step === 1) {
      // Submit form at final step
      try {
        await createRequisition({
          jobTitle: formData.jobTitle,
          department: formData.department,
          level: formData.level,
          urgency: formData.urgency as 'low' | 'medium' | 'high' | 'critical',
          hiringManagerId: 'user-current', // TODO: get from auth context
          description: '',
        });
      } catch {
        // Error already handled by hook
      }
    }
    if (step < 4) setStep((step + 1) as 1 | 2 | 3 | 4);
  };

  const handlePrev = () => {
    if (step > 1) setStep((step - 1) as 1 | 2 | 3 | 4);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-6 py-4">
          <h1 className="text-3xl font-bold text-gray-900">RHub › Hiring › New Requisition</h1>
          <p className="text-sm text-gray-500">Step {step} of 4</p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-8">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex justify-between mb-2">
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className={`flex-1 h-2 rounded-full mx-1 transition-colors ${
                  s <= step ? 'bg-blue-500' : 'bg-gray-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Success/Error Messages */}
        {createdRequisition && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-8">
            <p className="text-green-700 font-semibold">✅ Requisition created successfully!</p>
            <p className="text-green-600 text-sm">ID: {createdRequisition.id}</p>
          </div>
        )}
        {submitError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-8">
            <p className="text-red-700 font-semibold">Error creating requisition</p>
            <p className="text-red-600 text-sm">{submitError.message}</p>
          </div>
        )}

        {/* Form Content */}
        <div className="bg-white rounded-lg shadow-md p-8 mb-8">
          {step === 1 && (
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Step 1: Basic Information</h2>
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">
                    Job Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Senior Engineer"
                    value={formData.jobTitle}
                    onChange={(e) => handleInputChange('jobTitle', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">
                    Department *
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => handleInputChange('department', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select department</option>
                    <option>Engineering</option>
                    <option>Sales</option>
                    <option>Operations</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">
                    Level *
                  </label>
                  <select
                    value={formData.level}
                    onChange={(e) => handleInputChange('level', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select level</option>
                    <option>Junior</option>
                    <option>Mid-level</option>
                    <option>Senior</option>
                    <option>Lead</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">
                    Urgency *
                  </label>
                  <div className="flex gap-4">
                    {['low', 'medium', 'high', 'critical'].map((level) => (
                      <label key={level} className="flex items-center cursor-pointer">
                        <input
                          type="radio"
                          name="urgency"
                          value={level}
                          checked={formData.urgency === level}
                          onChange={(e) => handleInputChange('urgency', e.target.value)}
                          className="w-4 h-4"
                        />
                        <span className="ml-2 text-sm text-gray-700 capitalize">{level}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Step 2: Approval Routing</h2>
              <div className="space-y-3">
                <p className="text-gray-600 mb-6">Approval chain is auto-determined by budget & level</p>
                {[
                  { name: 'Engineering Manager (Sarah)', status: 'Approved' },
                  { name: 'Finance Director (Michael)', status: 'Pending review (1h)' },
                  { name: 'CFO (Jennifer)', status: 'Pending Finance review' },
                  { name: 'CEO', status: 'Will review after CFO' },
                ].map((approver, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200"
                  >
                    <div>
                      <p className="font-semibold text-gray-900">{approver.name}</p>
                      <p className="text-sm text-gray-600">{approver.status}</p>
                    </div>
                    <span>{idx === 0 ? '✅' : '⏳'}</span>
                  </div>
                ))}
                <p className="text-sm text-blue-600 mt-4">
                  💡 Estimated approval time: 1-2 days
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Step 3: Candidate Pipeline</h2>
              <div className="space-y-4">
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                  <p className="text-sm text-blue-700">
                    📌 Once approved, you&apos;ll manage candidates here. View screening, interviews, and feedback.
                  </p>
                </div>
                <div className="space-y-3">
                  {mockRequisition.candidates.slice(0, 3).map((candidate) => (
                    <div key={candidate.id} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-gray-900">{candidate.name}</p>
                          <p className="text-sm text-gray-600">{candidate.email}</p>
                        </div>
                        <span className="text-sm font-semibold text-green-600">{candidate.score?.toFixed(1)}/10</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Step 4: Decision Summary</h2>
              <div className="space-y-4">
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <p className="font-semibold text-green-900">✅ Recommended Candidate: Bob Johnson</p>
                  <p className="text-sm text-green-700">Average score: 8.0/10 (3 interviewers)</p>
                </div>

                <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <h4 className="font-semibold text-gray-900 mb-3">Interview Feedback:</h4>
                  {mockRequisition.candidates[2].feedbacks?.map((fb) => (
                    <div key={fb.id} className="flex justify-between text-sm mb-2">
                      <span className="text-gray-700">{fb.reviewer}</span>
                      <span className="font-semibold text-gray-900">{fb.score}/10</span>
                    </div>
                  )) || <p className="text-gray-600">No feedback yet</p>}
                </div>

                <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm text-blue-700">
                    Next: Generate offer letter, send for approval, coordinate start date
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex justify-between items-center">
          <Button
            variant="secondary"
            onClick={handlePrev}
            disabled={step === 1}
            className={step === 1 ? 'opacity-50 cursor-not-allowed' : ''}
          >
            ← Back
          </Button>

          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => console.log('Save draft')}>
              💾 Save Draft
            </Button>
            <Button
              variant="primary"
              onClick={handleNext}
              disabled={step === 4 || submitting}
              className={(step === 4 || submitting) ? 'opacity-50 cursor-not-allowed' : ''}
            >
              {submitting ? 'Submitting...' : step === 4 ? 'Complete ✓' : 'Next →'}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
