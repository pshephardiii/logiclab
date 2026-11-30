import { lineAction } from '../../../../test/proof-controls';
import { installDialogStub } from '../../../../test/unsaved-work';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import type { CreateLibraryProblemRequest } from '@logiclab/contracts/problem-library';
import type { FitchDerivationDefinition } from '@logiclab/contracts/derivation';
import type { FitchProof } from '@logiclab/contracts';
import { derivationDefinition, derivationDraft } from '../../../../test/derivation';
import { ProblemForm } from './ProblemForm';

installDialogStub();

function setup(definition = derivationDefinition) {
  const onSave = vi
    .fn<(input: CreateLibraryProblemRequest) => Promise<boolean>>()
    .mockResolvedValue(false);
  render(
    <ProblemForm
      problem={{ ...derivationDraft, definition }}
      initialAuthoringStep="reference"
      busy={false}
      onSave={onSave}
      onPreview={vi.fn()}
      onDirty={vi.fn()}
    />,
  );
  return { user: userEvent.setup(), onSave };
}

function setupCitedProof() {
  const premiseIds = [crypto.randomUUID(), crypto.randomUUID()];
  const lineIds = [crypto.randomUUID(), crypto.randomUUID()];
  const inferenceId = crypto.randomUUID();
  const proof: FitchProof = {
    proofVersion: 1,
    format: 'fitch',
    blocks: [],
    steps: [
      {
        kind: 'premise',
        id: lineIds[0]!,
        blockId: null,
        formula: 'P',
        premiseId: premiseIds[0]!,
      },
      {
        kind: 'premise',
        id: lineIds[1]!,
        blockId: null,
        formula: 'P → Q',
        premiseId: premiseIds[1]!,
      },
      {
        kind: 'inference',
        id: inferenceId,
        blockId: null,
        formula: 'Q',
        ruleId: 'implication_elimination',
        lineReferences: [...lineIds],
        subproofReferences: [],
      },
    ],
  };
  const original = structuredClone(proof);

  // Exercise citation identity from saved work; proof construction is covered separately.
  const view = setup({
    ...derivationDefinition,
    premises: [
      { id: premiseIds[0]!, formula: 'P' },
      { id: premiseIds[1]!, formula: 'P → Q' },
    ],
    conclusion: 'Q',
    rules: [
      { id: 'implication_elimination', label: 'MP' },
      { id: 'excluded_middle', label: 'Excluded middle' },
    ],
    referenceProof: proof,
  });

  return { ...view, proof: original, lineIds, inferenceId };
}

async function conditionalProof() {
  const view = setup();
  const { user } = view;
  await user.click(screen.getByRole('button', { name: 'Start reference proof' }));
  await user.click(screen.getByRole('button', { name: 'Open subproof' }));
  await user.type(screen.getByLabelText('Formula for line 1'), 'P');
  await user.click(screen.getByRole('button', { name: 'Add line' }));
  const block = screen.getByLabelText('Current proof scope').getAttribute('data-scope-id')!;
  await lineAction(user, 1, 'Close subproof at line 1');
  await user.type(screen.getByLabelText('Formula for line 2'), 'P -> P');
  await user.selectOptions(screen.getByLabelText('Rule for line 2'), 'implication_introduction');
  await user.selectOptions(screen.getByLabelText('Line 2 subproof 1'), block);
  await user.click(screen.getByRole('button', { name: 'Add line' }));
  await lineAction(user, 2, 'Edit line 2');
  return { ...view, block };
}

test('authors, locally checks and saves a valid single-assumption conditional proof without auto-saving', async () => {
  const { user, onSave } = await conditionalProof();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(onSave).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Check current proof' }));
  expect(screen.getByRole('status')).toHaveTextContent('Current reference accepted');
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  const definition = onSave.mock.calls[0]![0].definition;
  if (definition.type !== 'derivation' || definition.format !== 'fitch')
    throw new Error('Expected derivation');
  expect(definition.referenceProof!.steps).toHaveLength(2);
  expect(definition.referenceProof!.blocks[0]!.endId).toBe(definition.referenceProof!.steps[0]!.id);
  await user.type(screen.getByLabelText('Formula for line 2'), ' &');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Check current proof' }));
  expect(screen.getByRole('status')).toHaveTextContent('needs correction');
  expect(screen.getByText(/Line 2:/)).toBeInTheDocument();
});

test('line insertion/deletion preserve selected citation IDs and expose missing targets', async () => {
  const { user, onSave, lineIds, inferenceId } = setupCitedProof();
  await user.click(screen.getByRole('button', { name: 'Check current proof' }));
  expect(screen.getByRole('status')).toHaveTextContent('accepted');
  await lineAction(user, 1, 'Insert before line 1');
  await user.click(screen.getByLabelText('Formula for line 1'));
  await user.paste('P v !P');
  await user.selectOptions(screen.getByLabelText('Rule for line 1'), 'excluded_middle');
  await user.click(screen.getByRole('button', { name: 'Add line' }));
  await lineAction(user, 4, 'Edit line 4');
  expect(screen.getByLabelText('Line 4 citation 1')).toHaveValue(lineIds[0]);
  expect(screen.getByLabelText('Line 4 citation 2')).toHaveValue(lineIds[1]);
  await lineAction(user, 2, 'Edit line 2');
  await lineAction(user, 2, 'Delete line 2');
  await user.click(screen.getByRole('button', { name: 'Confirm deletion' }));
  await lineAction(user, 3, 'Edit line 3');
  expect(screen.getByLabelText('Formula for line 3')).toHaveValue('Q');
  expect(screen.getByLabelText('Line 3 citation 1')).toHaveValue(lineIds[0]);
  expect(screen.getByLabelText('Line 3 citation 2')).toHaveValue(lineIds[1]);
  expect(
    within(screen.getByLabelText('Line 3 citation 1')).getByRole('option', {
      name: /Missing or unavailable/,
    }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  const value = onSave.mock.calls[0]![0].definition;
  if (value.type !== 'derivation' || value.format !== 'fitch')
    throw new Error('Expected Fitch derivation');
  expect(value.referenceProof!.steps).toHaveLength(3);
  expect(value.referenceProof!.steps[2]).toMatchObject({
    id: inferenceId,
    lineReferences: lineIds,
  });
  expect(value.referenceProof!.steps.some((step) => step.id === lineIds[0])).toBe(false);
});

test('cancelling selected-line deletion retains the saved proof and its citations', async () => {
  const { user, onSave, proof, lineIds } = setupCitedProof();
  await lineAction(user, 1, 'Edit line 1');
  await lineAction(user, 1, 'Delete line 1');
  await user.click(screen.getByRole('button', { name: 'Keep reference work' }));
  expect(screen.getByLabelText('Formula for line 1')).toHaveValue('P');
  await lineAction(user, 3, 'Edit line 3');
  expect(screen.getByLabelText('Formula for line 3')).toHaveValue('Q');
  expect(screen.getByLabelText('Line 3 citation 1')).toHaveValue(lineIds[0]);
  expect(screen.getByLabelText('Line 3 citation 2')).toHaveValue(lineIds[1]);
  expect(onSave).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  expect(onSave.mock.calls[0]![0].definition).toMatchObject({ referenceProof: proof });
});

test('subproof deletion is explicit, removes its lines and leaves surviving subproof citations unresolved', async () => {
  const { user, block } = await conditionalProof();
  await lineAction(user, 1, 'Delete subproof at line 1');
  expect(screen.getByRole('dialog', { name: 'Confirm reference deletion' })).toHaveTextContent(
    'Delete 1 reference line',
  );
  expect(screen.getByLabelText('Formula for line 2')).toHaveValue('P → P');
  await user.click(screen.getByRole('button', { name: 'Confirm deletion' }));
  expect(screen.getByLabelText('Formula for line 1')).toHaveValue('P → P');
  expect(screen.getByLabelText('Line 1 subproof 1')).toHaveValue(block);
  await user.click(screen.getByRole('button', { name: 'Check current proof' }));
  expect(screen.getByRole('status')).toHaveTextContent('needs correction');
});

test('missing references and ambiguous identities are inspectable without silent repair', async () => {
  const id = crypto.randomUUID();
  const proof: FitchProof = {
    proofVersion: 1,
    format: 'fitch',
    blocks: [],
    steps: [
      { kind: 'premise', id, blockId: null, formula: 'P', premiseId: null },
      { kind: 'premise', id, blockId: null, formula: 'Q', premiseId: null },
    ],
  };
  const { user, onSave } = setup({ ...derivationDefinition, referenceProof: proof });
  expect(screen.getByRole('alert')).toHaveTextContent('duplicate or colliding identities');
  expect(screen.queryByRole('button', { name: 'Add inference line' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  expect(onSave.mock.calls[0]![0].definition).toMatchObject({ referenceProof: proof });
  await user.click(screen.getByRole('button', { name: 'Remove reference proof' }));
  expect(screen.queryByRole('button', { name: 'Start reference proof' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Confirm deletion' }));
  expect(screen.getByRole('button', { name: 'Start reference proof' })).toBeInTheDocument();
});

test('checks unsupported/incomplete statements explicitly and preserves blank reference work', async () => {
  const definition: FitchDerivationDefinition = {
    ...derivationDefinition,
    conclusion: '',
    referenceProof: { proofVersion: 1, format: 'fitch', steps: [], blocks: [] },
  };
  const { user, onSave } = setup(definition);
  await user.click(screen.getByRole('button', { name: 'Check current proof' }));
  expect(screen.getByRole('status')).toHaveTextContent('could not be fully assessed');
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  expect(onSave.mock.calls[0]![0].definition).toEqual({ ...definition, formulaGroupingVersion: 1 });
});

test('unconfirmed Fitch entries gate checking, saving and preview without saving a partial row', async () => {
  const { user, onSave } = setup();
  await user.click(screen.getByRole('button', { name: 'Start reference proof' }));
  await user.type(screen.getByLabelText('Formula for line 1'), 'P &');
  expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Preview draft' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Check current proof' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '1. Problem details' })).toBeDisabled();
  expect(onSave).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Discard entry' }));
  expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: 'Open subproof' }));
  await user.type(screen.getByLabelText('Formula for line 1'), 'P &');
  await user.click(screen.getByRole('button', { name: 'Add line' }));
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  const definition = onSave.mock.calls[0]![0].definition;
  if (definition.type !== 'derivation' || definition.format !== 'fitch')
    throw new Error('Expected Fitch');
  expect(definition.referenceProof!.steps).toHaveLength(1);
  expect(definition.referenceProof!.steps[0]!.formula).toBe('P ∧');
  expect(screen.getByRole('region', { name: 'Entered Fitch proof' })).toHaveTextContent('P ∧');
});
