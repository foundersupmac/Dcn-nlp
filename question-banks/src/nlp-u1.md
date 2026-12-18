# Advanced NLP · Unit 1 · Transformer foundations and architecture

*DSC-M-AIML-484T · Lectures 1 to 8 · Exam is theory only. Every question below has a model answer written the way a student could write it in the exam.*

## Conventions used in this unit

| Item | Convention |
|---|---|
| Sentence markers | ⟨s⟩ starts a sentence and ⟨/s⟩ ends it. ⟨/s⟩ is predicted like a word; ⟨s⟩ is never predicted. |
| Bigram estimate | Maximum likelihood: P(wᵢ \| wᵢ₋₁) = C(wᵢ₋₁ wᵢ) ÷ C(wᵢ₋₁), with C the count in the training corpus. |
| Add-one smoothing | V is the number of word types that can come next: every word of the corpus plus ⟨/s⟩, but not ⟨s⟩. |
| Perplexity | N counts the predicted tokens: the words plus ⟨/s⟩, not ⟨s⟩. |
| Logarithms | Losses and softmax use the natural log ln and e ≈ 2.71828. tf-idf uses log₁₀ (SLP3's convention). |
| tf-idf | tf = log₁₀(count + 1), idf = log₁₀(N ÷ df), weight = tf × idf, with N documents in the collection and df the number of documents that contain the word. |
| Angles | Sines and cosines in positional encoding are in radians. |
| Vectors | Row vectors; q = xW. Toy vectors in the questions stand for learned ones. |
| Attention | Scores are divided by √dₖ, where dₖ is the length of one key (of one head). Softmax runs along each row (one query at a time). |
| Parameter counts | Weights only, biases ignored, unless the question says "with biases". A layer norm has 2 × d_model parameters (γ and β). |
| Layer norm | The variance divides by d (the number of features), not d − 1. ε is ignored in hand working. γ = 1, β = 0 unless given. |
| BPE | Words are split into characters with an end-of-word mark `_`. Pair counts are weighted by word frequency. Ties are broken by the order in which the pair first appears. |
| MLM | BERT's rule: 15% of tokens are chosen; of these 80% become [MASK], 10% a random token, 10% stay unchanged. |
| Rounding | Keep full precision in the working. Give probabilities, weights and cosines to 3 decimal places and positional encodings to 4, unless the question says otherwise. |

## Contents of this unit

| Section | Marks each | Questions | Marks |
|---|---|---|---|
| A · Very short answers | 1 | 25 | 25 |
| B · Short answers | 2 | 20 | 40 |
| C · Short answers | 3 | 15 | 45 |
| D · Numericals (16 direct, 4 multi-step) | 3 | 20 | 60 |
| E · Long answers | 5 | 10 | 50 |
| F · Long answers | 6 | 8 | 48 |
| G · Long answers | 7 | 8 | 56 |
| Total | | 106 | 324 |

| Lecture | Topic | Questions |
|---|---|---|
| L1 | Limitations of bag-of-words and n-gram models | A1, A2, A3, B1, B2, B3, C1, C2, D1, D2, D3, E1, E9, F1, G1 |
| L2 | Word embeddings overview | A4, A5, A6, B4, B5, C3, C4, D4, D5, D6, E2, F2, G2 |
| L3 | RNN, LSTM and GRU limitations; attention mechanism motivation | A7, A8, A9, B6, B7, B8, C5, C6, D7, D8, E3, F3, G3 |
| L4 | Scaled dot-product attention | A10, A11, A12, B9, B10, C7, C8, D9, D10, D11, E4, F4, G4 |
| L5 | Self-attention, cross-attention and multi-head attention | A13, A14, A15, B11, B12, B13, C9, C10, D12, D13, E5, F5, G5 |
| L6 | Transformer encoder-decoder architecture; positional encoding | A16, A17, A18, B14, B15, C11, C12, D14, D15, D16, E6, F6, G6 |
| L7 | Feed-forward networks, residual connections and layer normalization | A19, A20, A21, B16, B17, C13, D17, D18, E7, F7, G7 |
| L8 | Tokenization (BPE, WordPiece, SentencePiece); masked and causal language modeling | A22, A23, A24, A25, B18, B19, B20, C14, C15, D19, D20, E8, E10, F8, G8 |

## Formula sheet

| Quantity | Formula | Symbols |
|---|---|---|
| Chain rule | P(w₁ … wₙ) = P(w₁) × P(w₂ \| w₁) × … × P(wₙ \| w₁ … wₙ₋₁) | wᵢ the i-th word |
| Markov (bigram) assumption | P(wᵢ \| w₁ … wᵢ₋₁) ≈ P(wᵢ \| wᵢ₋₁) | an n-gram model keeps n − 1 words |
| MLE bigram | P(wᵢ \| wᵢ₋₁) = C(wᵢ₋₁ wᵢ) ÷ C(wᵢ₋₁) | C a count |
| Add-one (Laplace) | (C(wᵢ₋₁ wᵢ) + 1) ÷ (C(wᵢ₋₁) + V) | V word types that can come next |
| Perplexity | PP = P(w₁ … w_N)^(−1/N) | N predicted tokens |
| Possible n-grams | Vⁿ | V vocabulary size |
| Dot product and length | A · B = Σ aᵢbᵢ; \|A\| = √(A · A) | |
| Cosine similarity | cos(A, B) = (A · B) ÷ (\|A\| × \|B\|) | 1 same direction, 0 right angle |
| tf-idf | w = log₁₀(count + 1) × log₁₀(N ÷ df) | N documents, df documents with the word |
| Sigmoid | σ(x) = 1 ÷ (1 + e⁻ˣ) | |
| Skip-gram | P(+ \| w, c) = σ(w · c); loss L = −ln σ(w · c₊) − Σ ln σ(−w · c₋) | w target, c₊ true context, c₋ negatives |
| Embedding table | V × d numbers | d dimensions |
| RNN step | hₜ = tanh(U hₜ₋₁ + W xₜ) | U, W weights |
| Gradient over k steps | factorᵏ; below 1% when k > ln 0.01 ÷ ln(factor) | |
| Gradient clipping | g ← g × threshold ÷ \|g\| when \|g\| > threshold | |
| LSTM | cₜ = fₜ ⊙ cₜ₋₁ + iₜ ⊙ gₜ; hₜ = oₜ ⊙ tanh(cₜ) | f, i, o gates; g candidate |
| GRU | hₜ = zₜ ⊙ hₜ₋₁ + (1 − zₜ) ⊙ h̃ₜ | z update gate |
| Recurrent weight block | h × (h + x) + h | h hidden size, x input size; RNN 1, GRU 3, LSTM 4 blocks |
| Softmax | pᵢ = e^sᵢ ÷ Σⱼ e^sⱼ | |
| Softmax of two scores | larger weight = 1 ÷ (1 + e^(−d)) | d the difference of the two scores |
| Scaled dot-product attention | Attention(Q, K, V) = softmax(QKᵀ ÷ √dₖ) V | Q, K: n × dₖ; V: n × dᵥ |
| Projections | Q = XW^Q, K = XW^K, V = XW^V | X input rows |
| Head size | dₖ = d_model ÷ h | h heads |
| Multi-head attention | Concat(head₁ … head_h) W^O; weights 4 × d_model² (+ 4 × d_model biases) | |
| Attention weights in one layer | h × n² (self); h × m × n (cross) | n, m tokens |
| Sinusoidal positional encoding | PE(pos, 2i) = sin(pos ÷ 10000^(2i/d)); PE(pos, 2i + 1) = cos(pos ÷ 10000^(2i/d)) | i pair number, d = d_model |
| Learned position table | max length × d_model | |
| Causal mask | n(n + 1)/2 allowed, n(n − 1)/2 blocked | n tokens |
| Attention blocks in an encoder-decoder | N × 1 + N × 2 | N layers per stack |
| Feed-forward network | FFN(x) = max(0, xW₁ + b₁)W₂ + b₂ | W₁: d_model × d_ff |
| FFN parameters | 2 × d_model × d_ff + d_ff + d_model | |
| GELU | x × Φ(x) | Φ standard normal CDF |
| Residual connection | y = x + F(x); dy/dx = 1 + F′(x) | |
| Layer norm | γ ⊙ (x − μ) ÷ √(σ² + ε) + β | μ, σ² over the d features of one token |
| Post-norm and pre-norm | LN(x + F(x)) and x + F(LN(x)) | |
| BPE vocabulary | c + k | c starting symbols, k merges |
| WordPiece score | count(ab) ÷ (count(a) × count(b)) | |
| Unigram split | P(t₁) × P(t₂) × … | pieces of one split |
| MLM counts | chosen 0.15n; then 80% [MASK], 10% random, 10% same | n tokens |
| CLM | n − 1 predictions; loss at one position −ln P(true token) | |

## Section A · Very short answers (1 mark)

**A1.** [L1] What is the Markov assumption?

::: answer
The assumption that the probability of the next word depends only on the last few words, not on the whole history. For a bigram model, P(wᵢ | w₁ … wᵢ₋₁) ≈ P(wᵢ | wᵢ₋₁).
:::

**A2.** [L1] Define perplexity.

::: answer
The inverse probability of a test text, normalised by the number of predicted tokens: PP = P(w₁ … w_N)^(−1/N). Lower perplexity means a better language model.
:::

**A3.** [L1] What is a bag-of-words representation?

::: answer
A text represented as an unordered collection of its words: a count vector as long as the vocabulary, keeping how often each word occurs and losing word order.
:::

**A4.** [L2] State the distributional hypothesis.

::: answer
Words that occur in similar contexts tend to have similar meanings ("You shall know a word by the company it keeps", Firth 1957).
:::

**A5.** [L2] What is a one-hot vector?

::: answer
A vector as long as the vocabulary (length V) with a 1 at the word's own index and 0 everywhere else.
:::

**A6.** [L2] What is a static word embedding?

::: answer
One fixed dense vector per word type, used in every sentence whatever the context; word2vec, GloVe and fastText give static embeddings.
:::

**A7.** [L3] What is the vanishing gradient problem?

::: answer
When each step back through time multiplies the gradient by a factor below 1, the gradient shrinks exponentially with distance, so early inputs get almost no learning signal and long-range dependencies cannot be learned.
:::

**A8.** [L3] What is the hidden state of an RNN?

::: answer
The vector hₜ that the RNN carries from one step to the next; it summarises the sequence read so far and is updated as hₜ = tanh(U hₜ₋₁ + W xₜ).
:::

**A9.** [L3] What is gradient clipping?

::: answer
A fix for exploding gradients: when the length of the gradient g exceeds a threshold, it is rescaled to that length, g ← g × threshold ÷ |g|, keeping its direction.
:::

**A10.** [L4] Write the formula of scaled dot-product attention.

::: answer
Attention(Q, K, V) = softmax(QKᵀ ÷ √dₖ) V, where Q, K and V are the query, key and value matrices and dₖ is the length of one key.
:::

**A11.** [L4] What do the attention weights of one query add up to?

::: answer
They add up to 1, because they are the output of a softmax over that query's scores (each row of the weight matrix sums to 1).
:::

**A12.** [L4] What is the role of the value vector in attention?

::: answer
The value v = xW_V is the information a word passes on; the output for a query is the weighted sum of the values, using the attention weights.
:::

**A13.** [L5] What is self-attention?

::: answer
Attention in which the queries, keys and values all come from the same sequence, so every position attends to every position of that sequence (itself included).
:::

**A14.** [L5] In cross-attention, where do the queries, keys and values come from?

::: answer
The queries come from the decoder (the output written so far); the keys and values come from the encoder output (the input sequence).
:::

**A15.** [L5] What is the output projection W^O in multi-head attention?

::: answer
A learned matrix of size (h × dᵥ) × d_model that mixes the concatenated outputs of the h heads back into one vector of d_model numbers.
:::

**A16.** [L6] Why does a Transformer need positional encoding?

::: answer
Self-attention ignores word order (shuffling the input only shuffles the output), so a vector that depends on the position is added to each token embedding to tell the model where the token sits.
:::

**A17.** [L6] What is masked self-attention?

::: answer
Self-attention in the decoder in which the scores of all later positions are set to −∞ before the softmax, so each position attends only to itself and earlier positions.
:::

**A18.** [L6] What is teacher forcing?

::: answer
In training, feeding the decoder the true target shifted one place right (⟨s⟩ y₁ … yₙ₋₁) instead of its own predictions, so that all positions are trained in one parallel pass.
:::

**A19.** [L7] What does a residual connection add?

::: answer
It adds a sub-layer's input to its output: y = x + F(x), giving the gradient a direct path through the block.
:::

**A20.** [L7] What is d_ff in the original Transformer?

::: answer
The inner (hidden) size of the position-wise feed-forward network: 2048, which is 4 × d_model = 4 × 512.
:::

**A21.** [L7] Write the formula of the position-wise feed-forward network.

::: answer
FFN(x) = max(0, xW₁ + b₁)W₂ + b₂, with W₁ of size d_model × d_ff and W₂ of size d_ff × d_model, applied to each position separately.
:::

**A22.** [L8] What is an out-of-vocabulary word?

::: answer
A word that is not in the model's fixed vocabulary; a word-level model replaces it with [UNK]. Subword tokenizers avoid this.
:::

**A23.** [L8] What does the ▁ symbol mean in SentencePiece output?

::: answer
It stands for a space: a piece that starts with ▁ begins a new word, so the original text is recovered by joining the pieces and turning ▁ back into spaces.
:::

**A24.** [L8] What does the prefix ## mean in WordPiece output?

::: answer
It marks a piece that continues the previous piece inside the same word, for example "sarees" → saree ##s. A piece without ## starts a word.
:::

**A25.** [L8] What is causal language modeling?

::: answer
Pretraining a model to predict each next token from the tokens before it only, P(wₜ | w₁ … wₜ₋₁), with a causal mask; GPT models are trained this way.
:::

## Section B · Short answers (2 marks)

**B1.** [L1] Give two limits of the bag-of-words representation.

::: answer
- Word order is lost: "the saree is good not bad" and "the saree is bad not good" give the same vector (cosine 1), though they mean opposite things.
- The vectors are huge and sparse with no notion of meaning: with 10,000 words a 20-word review is 99.8% zeros, and "saree" and "sari" share nothing (cosine 0). A fixed vocabulary also gives no column to new words.
:::

**B2.** [L1] Why is smoothing needed in n-gram models? Name one method.

::: answer
- Under maximum likelihood an n-gram never seen in training gets probability 0, and one zero factor makes the whole sentence probability 0 (and the perplexity infinite), though the sentence may be fine ("I like you").
- Smoothing moves a little probability from seen to unseen n-grams. Add-one (Laplace) smoothing: (C(wᵢ₋₁ wᵢ) + 1) ÷ (C(wᵢ₋₁) + V). Others: add-k, interpolation, backoff, Kneser-Ney.
:::

**B3.** [L1] Why can a larger n not fix the short memory of n-gram models?

::: answer
- The number of possible n-grams is Vⁿ: with V = 10,000 there are 10⁸ bigrams and 10¹² trigrams, so a larger n makes almost every n-gram unseen (sparsity grows).
- So the counts become zero or unreliable and smoothing only guesses; a clue 11 words back ("saree … was ___") stays out of reach of any practical n.
:::

**B4.** [L2] Distinguish skip-gram and CBOW.

::: answer
- Skip-gram uses the centre word to predict each word in its context window (one training pair per context word); it does well for rare words.
- CBOW (continuous bag-of-words) averages the vectors of the context words and predicts the centre word; order inside the window is ignored. Both are word2vec models and give static embeddings.
:::

**B5.** [L2] Why are one-hot vectors poor for measuring word similarity?

::: answer
- Any two different one-hot vectors have dot product 0, so their cosine is 0: "saree" is as far from "sari" as from "invoice".
- They are as long as the vocabulary (tens of thousands) and almost all zeros, so they waste memory and carry no meaning.
:::

**B6.** [L3] Name the gates of an LSTM and state what each does.

::: answer
- Forget gate fₜ: how much of the old cell state to keep (erase).
- Input gate iₜ: how much of the new candidate gₜ to write into the cell.
- Output gate oₜ: how much of the cell to show as the hidden state, hₜ = oₜ ⊙ tanh(cₜ). Each gate is a sigmoid between 0 and 1.
:::

**B7.** [L3] What is an exploding gradient and how is it handled?

::: answer
- When each step back multiplies the gradient by a factor above 1, it grows exponentially (1.1⁵⁰ ≈ 117), giving huge, unstable weight updates.
- It is handled by gradient clipping: if |g| exceeds a threshold, g ← g × threshold ÷ |g|, so the direction stays and the length is capped.
:::

**B8.** [L3] Name the two gates of a GRU and state what each does.

::: answer
- Update gate zₜ: mixes old and new memory, hₜ = zₜ ⊙ hₜ₋₁ + (1 − zₜ) ⊙ h̃ₜ; a value near 1 keeps the old state.
- Reset gate rₜ: decides how much of the previous state is used when forming the candidate h̃ₜ = tanh(W xₜ + U(rₜ ⊙ hₜ₋₁)). A GRU has no separate cell state.
:::

**B9.** [L4] Why do we divide the attention scores by √dₖ?

::: answer
- For query and key entries with mean 0 and variance 1, q · k has variance dₖ, so scores grow to a typical size of √dₖ (8 for dₖ = 64).
- Large scores make softmax nearly one-hot, where its slope is almost zero and learning stalls. Dividing by √dₖ brings the scores back to a typical size of about 1; the ranking does not change.
:::

**B10.** [L4] State the roles of query, key and value.

::: answer
- Query q = xW_Q: what this word is looking for. Key k = xW_K: what a word offers to be matched on; the score is q · k.
- Value v = xW_V: the information a word passes on; the output is the weighted sum of the values. (Shop analogy: request, shelf labels, cloth taken home.)
:::

**B11.** [L5] Differentiate self-attention and cross-attention.

::: answer
- Self-attention: Q, K and V all come from the same sequence; the weight grid is n × n; used in every encoder and decoder layer.
- Cross-attention: Q comes from the decoder, K and V from the encoder output; the grid is m × n (need not be square); used only in the decoder of encoder-decoder models.
:::

**B12.** [L5] Why does the Transformer use many attention heads?

::: answer
- One head gives each word one set of weights, one view; different heads can follow different relations at the same time (the previous word, the subject of a verb, what a pronoun refers to).
- With dₖ = d_model ÷ h the heads together cost the same 4 × d_model² weights as one full-width attention.
:::

**B13.** [L5] Why does multi-head attention need no more weights than one full-width head?

::: answer
- Each head's W^Q is d_model × dₖ with dₖ = d_model ÷ h, so the h heads together hold h × d_model × dₖ = d_model × d_model: one square matrix cut into h slices (the same for W^K and W^V).
- With W^O (d_model × d_model) the total stays 4 × d_model² whatever h is; more heads only make each head thinner.
:::

**B14.** [L6] Compare sinusoidal and learned positional encodings.

::: answer
- Sinusoidal: fixed sine and cosine waves of different speeds, PE(pos, 2i) = sin(pos ÷ 10000^(2i/d)); no learned weights; gives a vector for any position; a fixed offset is a linear map. Used in the original Transformer.
- Learned: a trained table of max length × d_model (512 × 768 = 393,216 in BERT-base); flexible, but has no row beyond its maximum length and late positions are trained less. Used in BERT and GPT-2. Vaswani et al. found nearly identical results.
:::

**B15.** [L6] What are the roles of the encoder and the decoder in a Transformer?

::: answer
- Encoder: reads the whole input at once with full self-attention and turns each input token into a contextual vector (the memory).
- Decoder: writes the output one token at a time, using masked self-attention on what it has written and cross-attention to the encoder output, then a linear layer and softmax over the vocabulary.
:::

**B16.** [L7] Compare batch normalization and layer normalization.

::: answer
- Batch norm normalises one feature over all examples in the batch; it depends on the batch and its size, needs stored averages at test time and is noisy with padded sentences of different lengths.
- Layer norm normalises over the features of one token; it is independent of other examples, works for a batch of one and behaves the same in training and in use. Transformers use layer norm.
:::

**B17.** [L7] Why is the Transformer's feed-forward network called position-wise?

::: answer
- The same W₁, b₁, W₂, b₂ are applied to every token position separately, like one small network run n times.
- No information passes between tokens inside the FFN; mixing between tokens is attention's job. (Each layer has its own FFN weights.)
:::

**B18.** [L8] Compare BPE and WordPiece.

::: answer
- Both start from characters and build a subword vocabulary by merging pairs. BPE merges the most frequent adjacent pair and saves merge rules, applied in order to new text (GPT-2 uses byte-level BPE).
- WordPiece merges the pair with the best likelihood score count(ab) ÷ (count(a) × count(b)), marks word-internal pieces with ##, and tokenizes by longest match; BERT uses it.
:::

**B19.** [L8] Why do Transformers use subword tokens rather than words or characters?

::: answer
- Words: a fixed word list leaves new spellings and names out-of-vocabulary ([UNK]), and every word adds an embedding row.
- Characters: never fail but make sequences about 5 times longer, and attention costs n² (200² = 40,000 cells against 40² = 1,600); single letters carry little meaning. Subwords keep frequent words whole and build rare ones from pieces, with no OOV.
:::

**B20.** [L8] Why does BERT not replace every chosen token with [MASK]?

::: answer
- [MASK] never appears in real use, so a model that only ever saw [MASK] at the chosen places would meet different inputs in fine-tuning.
- So of the 15% chosen tokens 80% become [MASK], 10% a random token and 10% stay unchanged; the model cannot tell which tokens were changed and must check every token against its context.
:::

## Section C · Short answers (3 marks)

**C1.** [L1] Explain, with an example, why two sentences with opposite meanings can get identical bag-of-words vectors.

::: answer
1. A bag-of-words keeps only how often each vocabulary word occurs; positions are thrown away.
2. "the saree is good not bad" and "the saree is bad not good" use the same six words once each, so both become [1, 1, 1, 1, 1, 1] and their cosine similarity is 1. ("Meera paid the tailor" and "the tailor paid Meera" behave the same way.)
3. A classifier on these vectors must give both the same label, although one is praise and the other a complaint. Adding word-pair columns helps a little, but grows the columns from V to V².
:::

**C2.** [L1] Explain the problem of zero counts in n-gram models and how add-one smoothing addresses it.

::: answer
1. Problem: MLE gives an unseen pair probability 0. In the corpus "I like tea", "I like coffee", "you like tea", the pair "like you" was never seen, so "I like you" gets probability 0 although every word is known; its perplexity is infinite.
2. Add-one: add 1 to every pair count and V to every row total: (C + 1) ÷ (C(prev) + V). With V = 6, P(you | like) = 1/9 and the sentence gets 1/504.
3. Cost: seen pairs lose probability, P(tea | like) falls from 2/3 to 3/9. Better methods (interpolation, backoff, Kneser-Ney) still only guess from short windows, and nothing helps a word outside the vocabulary.
:::

**C3.** [L2] How does GloVe differ from word2vec?

::: answer
1. word2vec is prediction-based: it slides a window over the text and trains a classifier (skip-gram or CBOW) on local (word, context) pairs one at a time.
2. GloVe is count-based: it first builds the global co-occurrence matrix X of the whole corpus, then fits vectors so that wᵢ · cⱼ + bᵢ + bⱼ ≈ log Xᵢⱼ, weighting frequent pairs more.
3. Both give one static vector per word and behave similarly in practice (analogies, similarity).
:::

**C4.** [L2] Why can a static embedding not represent the word "bank" well? How do contextual embeddings fix this?

::: answer
1. A static embedding gives one vector per word type. "I opened an account at the bank" and "we sat on the bank of the Sabarmati" need different meanings, so the single vector ends up a blend between money words and river words.
2. A contextual embedding gives each occurrence its own vector, computed from the whole sentence: the model's hidden state at that position (ELMo, BERT).
3. Attention mixes in the context words, so "bank" moves towards "account" in the first sentence and towards "river" in the second. Hindi "kal" (yesterday or tomorrow) is a similar case.
:::

**C5.** [L3] Why is the fixed context vector of an RNN encoder-decoder a bottleneck?

::: answer
1. The encoder squeezes the whole input into its last hidden state, the context vector c, of fixed size (say 512 numbers), and the decoder starts only from c.
2. The size does not grow with the input: 512 ÷ 10 = 51.2 numbers per word for 10 words but only 5.12 for 100 words, so long inputs lose detail and translation quality falls with length.
3. Attention removes the bottleneck: it keeps all encoder states and builds a fresh weighted context at each decoder step.
:::

**C6.** [L3] Compare LSTM and GRU.

::: answer
1. LSTM: three gates (forget, input, output), two states (cell c and hidden h), four weight blocks.
2. GRU: two gates (update, reset), one state h, three weight blocks, so it is lighter and faster.
3. Both give an additive memory path that reduces vanishing gradients and perform similarly on many tasks; both still process words one after another and still forget over very long distances.
:::

**C7.** [L4] Give the shapes of Q, K, V, QKᵀ and the output of attention for n words, key length dₖ and value length dᵥ.

::: answer
1. Q: n × dₖ; K: n × dₖ, so Kᵀ is dₖ × n; V: n × dᵥ.
2. QKᵀ, and the weight matrix after scaling and row softmax: n × n (entry (i, j) is query i against key j).
3. Output = weights × V: n × dᵥ, one new vector per word. For n = 512 the grid has 262,144 weights.
:::

**C8.** [L4] Compare additive and dot-product attention.

::: answer
1. Additive attention (Bahdanau et al.) scores a query and a key with a small feed-forward network with one hidden layer.
2. Dot-product attention (Luong et al.; Vaswani et al.) scores with q · k; for all pairs this is one matrix multiplication, so it is faster and uses less memory in practice.
3. Without scaling, dot-product attention does worse for large dₖ because softmax saturates; dividing by √dₖ fixes this, giving scaled dot-product attention.
:::

**C9.** [L5] Write the formula of multi-head attention and explain each symbol.

::: answer
1. MultiHead(Q, K, V) = Concat(head₁, …, head_h) W^O, with headᵢ = Attention(QWᵢ\^Q, KWᵢ\^K, VWᵢ\^V) = softmax((QWᵢ\^Q)(KWᵢ\^K)ᵀ ÷ √dₖ)(VWᵢ\^V).
2. h is the number of heads; Wᵢ^Q, Wᵢ^K, Wᵢ^V (each d_model × dₖ) are head i's own projections; dₖ = dᵥ = d_model ÷ h (512 ÷ 8 = 64).
3. Concat joins the h outputs into h × dᵥ = d_model numbers per token; W^O (d_model × d_model) mixes them. The output has the same size as the input, d_model.
:::

**C10.** [L5] Explain the three kinds of attention in an encoder-decoder Transformer.

::: answer
1. Encoder self-attention: the input (the Gujarati message) attends to itself; full n × n grid, no causal mask.
2. Decoder masked self-attention: the reply written so far attends to itself; later positions are masked with −∞, so only the lower triangle with the diagonal is used.
3. Decoder cross-attention: queries from the decoder, keys and values from the encoder output; an m × n grid, so each reply word can look at the whole message.
:::

**C11.** [L6] Why is the decoder input "shifted right" during training?

::: answer
1. To produce "sorry your saree is torn", the decoder is fed "⟨s⟩ sorry your saree is" and must predict the next word at every position: input ⟨s⟩ y₁ … yₙ₋₁, targets y₁ … yₙ.
2. Feeding the true target this way (teacher forcing) trains all positions in one parallel pass.
3. The causal mask stops position i from looking at later inputs, which would let it copy the answer it is meant to predict.
:::

**C12.** [L6] Show why self-attention alone cannot tell "dog bites man" from "man bites dog".

::: answer
1. Self-attention compares each query with a set of keys and averages values; nothing in it depends on where a token sits. Shuffle the input rows and the output rows are shuffled the same way (permutation equivariance).
2. With dog = [1, 0], bites = [0, 1], man = [1, 1] and identity projections, "dog" gets weights [0.401, 0.198, 0.401] and output [0.802, 0.599] in both sentences: the biter and the bitten look the same.
3. Adding a position vector to each embedding (sinusoidal or learned) makes the inputs, and so the outputs, differ.
:::

**C13.** [L7] Why do residual connections help a deep Transformer train?

::: answer
1. With y = x + F(x) the gradient through a block is 1 + F′(x); the 1 is a straight road, so part of the gradient reaches every block unchanged, instead of a product of factors such as 0.5¹² ≈ 0.000244.
2. Each block can be gone through or round, so L blocks give 2ᴸ paths (4,096 for 12), including short ones that keep training alive.
3. A block only has to learn a change to x; if F(x) = 0 it passes x on, so adding blocks does no harm. (Idea from ResNet, He et al. 2016.)
:::

**C14.** [L8] Explain SentencePiece and the unigram method.

::: answer
1. SentencePiece trains directly on raw sentences, treating the space as an ordinary symbol written ▁; no language-specific word splitting is needed, and the text is recovered exactly. It suits Gujarati, Hindi and scripts without spaces. T5 and ALBERT use it.
2. It can learn pieces with BPE or with the unigram method. Unigram gives each piece a probability, starts from a large candidate set and repeatedly removes the pieces whose removal lowers the corpus likelihood least (BPE grows, unigram shrinks).
3. To tokenize, unigram picks the most probable split: with P(sare) = 0.1, P(e) = 0.2, P(saree) = 0.01, sare + e (0.02) beats saree (0.01).
:::

**C15.** [L8] Explain causal language modeling: its objective, its mask, its number of predictions and its loss.

::: answer
1. Objective: read left to right and predict the next token, P(wₜ | w₁ … wₜ₋₁) (next-token prediction); self-supervised, the text is its own label.
2. Mask: the causal mask lets each position see only itself and earlier tokens. One pass over n tokens gives n − 1 predictions at once (8 for a 9-token sentence).
3. Loss at one position: −ln P(true token); 0.478 if the true token gets 0.62, 2.996 if it gets 0.05. Training lowers the average. GPT models are trained this way.
:::

## Section D · Numericals (3 marks)

Each numerical is tagged [direct] (one substitution into the formula sheet) or [multi-step] (two or three linked steps). Sixteen of the twenty are [direct].

**D1.** [L1] [direct] Corpus: "I like tea", "I like coffee", "you like tea". Using a bigram model with ⟨s⟩ and ⟨/s⟩, find P(like | I), P(tea | like) and P(⟨s⟩ I like tea ⟨/s⟩).

::: answer
1. Counts of the previous words: C(⟨s⟩) = 3, C(I) = 2, C(like) = 3, C(tea) = 2.
2. P(like | I) = C(I like) ÷ C(I) = 2/2 = 1.
3. P(tea | like) = 2/3 ≈ 0.667.
4. P(⟨s⟩ I like tea ⟨/s⟩) = P(I | ⟨s⟩) × P(like | I) × P(tea | like) × P(⟨/s⟩ | tea) = 2/3 × 1 × 2/3 × 2/2 = 4/9.

**Answer: P(like | I) = 1, P(tea | like) = 0.667, P(⟨s⟩ I like tea ⟨/s⟩) = 4/9 = 0.444.**
:::

**D2.** [L1] [direct] A bigram model gives the test sentence "I like tea" (4 predicted tokens including ⟨/s⟩) probability 4/9. Find its perplexity. With add-one smoothing the same sentence gets probability 1/64; find the perplexity again.

::: answer
1. PP = P^(−1/N) with N = 4.
2. Plain: (4/9)^(−1/4) = (9/4)^(1/4) = 2.25^(1/4) = √1.5 ≈ 1.225.
3. Add-one: (1/64)^(−1/4) = 64^(1/4) = √8 ≈ 2.828. Smoothing gives seen text a little less probability, so perplexity rises.

**Answer: perplexity 1.225 without smoothing and 2.828 with add-one.**
:::

**D3.** [L1] [multi-step] For the corpus of D1, use add-one smoothing (V = 6: I, you, like, tea, coffee, ⟨/s⟩) to find P(you | like), the probability of ⟨s⟩ I like you ⟨/s⟩ and its perplexity.

::: answer
1. P(I | ⟨s⟩) = (2 + 1) ÷ (3 + 6) = 3/9; P(like | I) = (2 + 1) ÷ (2 + 6) = 3/8.
2. P(you | like) = (0 + 1) ÷ (3 + 6) = 1/9 (it was 0 without smoothing); P(⟨/s⟩ | you) = (0 + 1) ÷ (1 + 6) = 1/7.
3. Product = 3/9 × 3/8 × 1/9 × 1/7 = 9/4536 = 1/504 ≈ 0.00198.
4. Perplexity with N = 4: 504^(1/4) = √22.45 ≈ 4.738.

**Answer: P(you | like) = 1/9; P(⟨s⟩ I like you ⟨/s⟩) = 1/504 = 0.00198; perplexity 4.738.**
:::

**D4.** [L2] [direct] Find the cosine similarity of A = [2, 1, 0] and B = [1, 1, 1].

::: answer
1. A · B = 2 × 1 + 1 × 1 + 0 × 1 = 3.
2. |A| = √(4 + 1 + 0) = √5 ≈ 2.236; |B| = √3 ≈ 1.732.
3. cos = 3 ÷ (2.236 × 1.732) = 3 ÷ √15 ≈ 0.775: fairly similar directions.

**Answer: cosine similarity = 0.775.**
:::

**D5.** [L2] [direct] Meera's store has N = 10 reviews. "saree" appears in 5 of them and "torn" in 1. In one review "saree" occurs 3 times and "torn" once. Using tf = log₁₀(count + 1) and idf = log₁₀(N ÷ df), find the tf-idf weight of each word in that review.

::: answer
1. saree: tf = log₁₀(3 + 1) = log₁₀ 4 = 0.602; idf = log₁₀(10 ÷ 5) = log₁₀ 2 = 0.301; weight = 0.602 × 0.301 = 0.181.
2. torn: tf = log₁₀(1 + 1) = 0.301; idf = log₁₀(10 ÷ 1) = 1; weight = 0.301 × 1 = 0.301.
3. "torn" gets the higher weight although it occurs less often, because it is rare in the collection and so tells more about this review. A word found in all 10 reviews gets idf = log₁₀ 1 = 0.

**Answer: tf-idf(saree) = 0.181, tf-idf(torn) = 0.301.**
:::

**D6.** [L2] [direct] With man = [1, 1], woman = [1, 3], king = [4, 1], queen = [4, 3] and prince = [3.5, 1.2], compute king − man + woman and find the nearest word (leaving out king, man and woman).

::: answer
1. king − man = [3, 0]; [3, 0] + woman = [4, 3].
2. cos([4, 3], queen) = 25 ÷ (5 × 5) = 1.000.
3. cos([4, 3], prince) = (14 + 3.6) ÷ (5 × √13.69) = 17.6 ÷ (5 × 3.7) = 0.951.
4. The nearest word is queen: the arrow man → woman equals the arrow king → queen.

**Answer: king − man + woman = [4, 3]; nearest word queen (cosine 1.000, against 0.951 for prince).**
:::

**D7.** [L3] [direct] A gradient keeps 0.9 of its size at each step back in time. How much is left after 50 steps? After how many steps does it first fall below 1%? What is left after 50 steps if the factor is 1.1?

::: answer
1. 0.9⁵⁰ ≈ 0.00515 (about 0.5%): vanishing.
2. Below 1% when k > ln 0.01 ÷ ln 0.9 = −4.605 ÷ −0.1054 ≈ 43.7, so after 44 steps.
3. 1.1⁵⁰ ≈ 117.4: exploding.

**Answer: 0.00515 left after 50 steps; below 1% after 44 steps; with factor 1.1 it grows to 117.4.**
:::

**D8.** [L3] [direct] One LSTM step has cₜ₋₁ = 2, fₜ = 0.9, iₜ = 0.2, gₜ = 0.5 and oₜ = 0.8. Find cₜ and hₜ.

::: answer
1. cₜ = fₜ × cₜ₋₁ + iₜ × gₜ = 0.9 × 2 + 0.2 × 0.5 = 1.8 + 0.1 = 1.9.
2. tanh(1.9) ≈ 0.956.
3. hₜ = oₜ × tanh(cₜ) = 0.8 × 0.956 ≈ 0.765.

**Answer: cₜ = 1.9 and hₜ = 0.765.**
:::

**D9.** [L4] [multi-step] Q = K = [[1, 0], [0, 1]], V = [[1, 2], [3, 4]] and dₖ = 2. Find the attention weights and the outputs.

::: answer
1. QKᵀ = [[1, 0], [0, 1]]. Divide by √2 ≈ 1.414: [[0.707, 0], [0, 0.707]].
2. Row 1: e^0.707 ≈ 2.028 and e⁰ = 1, sum 3.028; weights 2.028 ÷ 3.028 = 0.670 and 1 ÷ 3.028 = 0.330. Row 2 is the mirror image.
3. Output row 1 = 0.670 × [1, 2] + 0.330 × [3, 4] = [1.660, 2.660].
4. Output row 2 = 0.330 × [1, 2] + 0.670 × [3, 4] = [2.340, 3.340].

**Answer: weights [[0.670, 0.330], [0.330, 0.670]]; outputs [[1.660, 2.660], [2.340, 3.340]].**
:::

**D10.** [L4] [direct] q = [1, 1]; k₁ = [1, 1], k₂ = [1, −1]; v₁ = [4, 0], v₂ = [0, 4]; dₖ = 2. Find the attention weights and the output.

::: answer
1. Scores q · k₁ = 2 and q · k₂ = 0; scaled 2 ÷ 1.414 = 1.414 and 0; difference 1.414.
2. Weight of k₁ = 1 ÷ (1 + e^(−1.414)) = 4.113 ÷ 5.113 ≈ 0.804; weight of k₂ = 0.196.
3. Output = 0.804 × [4, 0] + 0.196 × [0, 4] = [3.218, 0.782].

**Answer: weights 0.804 and 0.196; output [3.218, 0.782].**
:::

**D11.** [L4] [direct] One query has raw scores [3, 1] against two keys, dₖ = 4, and the values are v₁ = [10, 0] and v₂ = [0, 10]. Find the weights and the output.

::: answer
1. Divide by √4 = 2: [1.5, 0.5]; difference 1.
2. Weight of word 1 = 1 ÷ (1 + e^(−1)) = 1 ÷ 1.368 ≈ 0.731; word 2: 0.269.
3. Output = 0.731 × [10, 0] + 0.269 × [0, 10] = [7.311, 2.689]. (Dividing by dₖ = 4 instead of √4 would wrongly give 0.622.)

**Answer: weights 0.731 and 0.269; output [7.311, 2.689].**
:::

**D12.** [L5] [direct] A Transformer has d_model = 512 and h = 8 heads. Find dₖ and the number of weights in one multi-head attention block, without and with biases.

::: answer
1. dₖ = d_model ÷ h = 512 ÷ 8 = 64.
2. W^Q, W^K, W^V for all heads and W^O: 4 × 512² = 4 × 262,144 = 1,048,576 weights.
3. With a bias vector of 512 on each of the four: 1,048,576 + 4 × 512 = 1,050,624.

**Answer: dₖ = 64; 1,048,576 weights without biases and 1,050,624 with biases.**
:::

**D13.** [L5] [direct] BERT-base has d_model = 768 and 12 heads and reads 128 tokens. Find dₖ, the projection weights of one multi-head attention block (biases ignored) and the number of attention weights in one layer.

::: answer
1. dₖ = 768 ÷ 12 = 64.
2. Projection weights = 4 × 768² = 4 × 589,824 = 2,359,296.
3. Attention weights = h × n² = 12 × 128² = 12 × 16,384 = 196,608.

**Answer: dₖ = 64; 2,359,296 projection weights; 196,608 attention weights per layer.**
:::

**D14.** [L6] [direct] Find the sinusoidal positional encoding PE(pos = 1) for d_model = 4.

::: answer
1. Two pairs: i = 0 (dimensions 0, 1) and i = 1 (dimensions 2, 3). Divisors 10000^(0/4) = 1 and 10000^(2/4) = 100.
2. i = 0: sin(1) = 0.8415, cos(1) = 0.5403 (radians).
3. i = 1: sin(1/100) = sin(0.01) = 0.0100, cos(0.01) = 1.0000 (0.99995).

**Answer: PE(1) = [0.8415, 0.5403, 0.0100, 1.0000].**
:::

**D15.** [L6] [direct] A model learns position embeddings for 512 positions with d_model = 768. How many weights is that? For a 6-token causal mask, how many cells are allowed and how many blocked?

::: answer
1. Learned table = max length × d_model = 512 × 768 = 393,216 weights (a sinusoidal encoding learns 0).
2. Allowed cells = n(n + 1)/2 = 6 × 7 ÷ 2 = 21.
3. Blocked cells = n(n − 1)/2 = 6 × 5 ÷ 2 = 15 (check: 21 + 15 = 36 = 6²).

**Answer: 393,216 weights; 21 cells allowed and 15 blocked.**
:::

**D16.** [L6] [multi-step] For d_model = 512, find PE(10, 2), the sine of pair i = 1 at position 10.

::: answer
1. Divisor = 10000^(2i/d) = 10000^(2/512) = e^(9.2103 ÷ 256) = e^0.03598 ≈ 1.0366.
2. Angle = 10 ÷ 1.03663 ≈ 9.6466 radians.
3. PE(10, 2) = sin(9.6466) ≈ −0.2200 (9.6466 − 3π = 0.2218, and sin is negative there). The slow pair has turned only a little more than one and a half circles in 10 positions.

**Answer: divisor 1.0366; PE(10, 2) = −0.2200.**
:::

**D17.** [L7] [direct] Find the number of parameters in the feed-forward network of a model with d_model = 768 and d_ff = 3072, with biases.

::: answer
1. W₁: 768 × 3072 = 2,359,296; b₁: 3,072.
2. W₂: 3072 × 768 = 2,359,296; b₂: 768.
3. Total = 2 × 2,359,296 + 3,072 + 768 = 4,722,432 (the BERT-base FFN).

**Answer: 4,722,432 parameters.**
:::

**D18.** [L7] [direct] Apply layer normalization (γ = 1, β = 0, ε ignored) to [1, 2, 3, 6].

::: answer
1. μ = (1 + 2 + 3 + 6) ÷ 4 = 3.
2. Deviations −2, −1, 0, 3; squares 4, 1, 0, 9; σ² = 14 ÷ 4 = 3.5; σ = √3.5 ≈ 1.871.
3. (x − μ) ÷ σ = [−2, −1, 0, 3] ÷ 1.871.

**Answer: [−1.069, −0.535, 0.000, 1.604].**
:::

**D19.** [L8] [direct] BERT pretrains on a passage of 200 tokens. How many tokens are chosen, masked, replaced randomly and left unchanged? How many predictions would a causal language model make on the same passage?

::: answer
1. Chosen: 0.15 × 200 = 30.
2. [MASK]: 0.8 × 30 = 24; random: 0.1 × 30 = 3; unchanged: 0.1 × 30 = 3. The loss is computed only at the 30 chosen positions; the other 170 give none.
3. CLM: n − 1 = 199 predictions.

**Answer: 30 chosen; 24 [MASK], 3 random, 3 unchanged; a causal model makes 199 predictions.**
:::

**D20.** [L8] [multi-step] Corpus: saree ×5, sari ×4, sarees ×2, share ×3. Perform two BPE merges, using `_` as the end-of-word mark, and give the vocabulary size.

::: answer
1. Characters: `s a r e e _` (×5), `s a r i _` (×4), `s a r e e s _` (×2), `s h a r e _` (×3). Starting symbols s, a, r, e, i, h, `_`: 7.
2. Pair counts: a+r = 5 + 4 + 2 + 3 = 14; s+a = 5 + 4 + 2 = 11; r+e = 5 + 2 + 3 = 10; e+`_` = 5 + 3 = 8; e+e = 5 + 2 = 7.
3. Merge 1: a + r → ar (14). Recount: s+ar = 11, ar+e = 10, e+`_` = 8.
4. Merge 2: s + ar → sar (11). Corpus: `sar e e _`, `sar i _`, `sar e e s _`, `s h ar e _`.
5. Vocabulary = c + k = 7 + 2 = 9.

**Answer: merge 1 a + r → ar (14), merge 2 s + ar → sar (11); vocabulary 9 symbols.**
:::

## Section E · Long answers (5 marks)

**E1.** [L1] Explain why n-gram models fail for long-range meaning, with examples.

::: answer
**Language models and the chain rule.** A language model gives a probability to a sentence: P(w₁ … wₙ) = P(w₁) × P(w₂ | w₁) × … × P(wₙ | w₁ … wₙ₋₁). The last factors need long histories, and most long histories never occur in any corpus, so they cannot be counted.

**The Markov assumption.** An n-gram model keeps only the last n − 1 words: a bigram model uses P(wᵢ | wᵢ₋₁), estimated as C(wᵢ₋₁ wᵢ) ÷ C(wᵢ₋₁). Everything further back is invisible.

**Long-range examples.** "The saree that my aunt bought from the Surat shop last Diwali was ___": the right word depends on "saree", 11 words back; a trigram sees only "Diwali was". Agreement ("The blouses that came with the saree were …") and negation ("not … at all") also cross long gaps.

**Why a bigger n does not help.** Possible n-grams grow as Vⁿ: with V = 10,000 there are 10⁸ bigrams and 10¹² trigrams. Most are never seen, MLE gives them 0, and one zero makes the sentence probability 0. Smoothing (add-one, backoff, Kneser-Ney) moves probability to unseen n-grams but cannot create missing evidence.

**No similarity.** Each word is a separate symbol: "saree is lovely" teaches nothing about "sari is lovely".

**What replaced n-grams.** Dense embeddings (similarity), recurrent networks and then attention (long-range context, every word one step away), subword tokens (unknown words).

**Diagram to draw.** A sentence in boxes; from the blank, an arrow back to only the previous one or two words (the Markov window) and a crossed-out long arc back to "saree".
:::

**E2.** [L2] Compare one-hot, static and contextual embeddings.

::: answer
**One-hot.** A vector of length V with a single 1. Not learned. Every pair of words has cosine 0, so no similarity; very long and sparse (50,000 numbers for a 50,000-word vocabulary).

**Static embeddings.** One short dense vector per word type (50 to 300 numbers), learned from text using the distributional hypothesis: word2vec (skip-gram, CBOW), GloVe, fastText. Similar words are close ("saree" and "sari"), and some relations are directions (king − man + woman ≈ queen). But one vector per word must serve every sense: "bank" of money and "bank" of a river get the same blend.

**Contextual embeddings.** A vector for each occurrence, computed from the whole sentence: the hidden state of ELMo, BERT or GPT at that position. "bank" in "account at the bank" moves towards money words; in "bank of the Sabarmati" towards river words. Attention does the mixing.

| Point | One-hot | Static | Contextual |
|---|---|---|---|
| Length | V | 50 to 300 | d_model (768 in BERT-base) |
| Dense or sparse | Sparse | Dense | Dense |
| Learned | No | Yes, from co-occurrence | Yes, by a deep network |
| Senses per word | none | one | one per occurrence |
| Examples | Bag-of-words columns | word2vec, GloVe, fastText | ELMo, BERT, GPT |

**Diagram to draw.** A 2-D map with a money cluster and a river cluster; one arrow for static "bank" between them; two arrows for contextual "bank", one into each cluster.
:::

**E3.** [L3] Explain the limits of RNN, LSTM and GRU that led to attention.

::: answer
**Vanishing and exploding gradients.** An RNN reads one word at a time, hₜ = tanh(U hₜ₋₁ + W xₜ). In backpropagation through time the gradient reaching an early word is a product of one factor per step: 0.9⁵⁰ ≈ 0.005 (vanishing), 1.1⁵⁰ ≈ 117 (exploding, fixed by clipping). Long-range dependencies cannot be learned: the word "Wrong" at the start of a 75-word complaint is forgotten.

**Gates help, but only partly.** LSTM (forget, input, output gates and a cell state) and GRU (update and reset gates) give an additive memory path; with a forget gate of 0.99, 0.99⁵⁰ ≈ 0.6 survives. But with 0.9 for 60 steps only 0.0018 is left: they still forget over long texts.

**Sequential processing.** Step t waits for step t − 1, so training cannot run in parallel over positions and is slow on GPUs; the first and last words are n − 1 steps apart.

**The context vector bottleneck.** In an encoder-decoder the whole input is squeezed into one fixed-size vector: 512 numbers give 51.2 per word for 10 words but 5.12 for 100.

**Attention as the answer.** Keep all encoder states; at each output step score them, softmax the scores and take the weighted sum. Every word is one step away and there is no single bottleneck. The Transformer then drops recurrence altogether.

**Diagram to draw.** An unrolled RNN with dashed backward arrows labelled "× 0.9", the last encoder state boxed as the bottleneck, and lines from one decoder step back to every encoder state labelled with weights.
:::

**E4.** [L4] Explain scaled dot-product attention step by step.

::: answer
**1. Projections.** Each word vector x gives a query q = xW_Q (what it looks for), a key k = xW_K (what it offers) and a value v = xW_V (what it passes on). Stacked for n words: Q and K are n × dₖ, V is n × dᵥ.

**2. Scores.** QKᵀ (n × n): entry (i, j) is qᵢ · kⱼ, large when query i matches key j.

**3. Scale.** Divide by √dₖ. For unit-variance entries q · k has variance dₖ; large scores make softmax nearly one-hot with tiny gradients. Scaling keeps the weights soft and does not change the ranking.

**4. Mask (optional).** Set the scores of positions that must not be seen (future words, padding) to −∞, so their weights become e^(−∞) = 0.

**5. Softmax on each row.** Weights αᵢⱼ = e^sᵢⱼ ÷ Σₗ e^sᵢₗ, positive and adding up to 1 for each query.

**6. Weighted sum.** Output = weights × V (n × dᵥ): each word gets a blend of all values.

Formula: Attention(Q, K, V) = softmax(QKᵀ ÷ √dₖ) V.

**Example.** In "the blouse that came with the saree was torn", the query of "torn" gives "blouse" weight 0.388 and "saree" only 0.143: "torn" now carries mostly blouse information.

**Diagram to draw.** Five boxes from the bottom: MatMul (Q, K) → Scale (÷ √dₖ) → Mask (dashed, optional) → SoftMax → MatMul with V entering from the side → output.
:::

**E5.** [L5] Explain multi-head attention with a neat diagram.

::: answer
**Idea.** One attention gives each word one set of weights. "torn" needs several things at once: which word is before it, what was torn, what the sentence is about. So h heads run in parallel, each free to learn a different relation.

**Each head.** Head i has its own Wᵢ\^Q, Wᵢ\^K, Wᵢ\^V of size d_model × dₖ, with dₖ = dᵥ = d_model ÷ h, and computes headᵢ = softmax((QWᵢ\^Q)(KWᵢ\^K)ᵀ ÷ √dₖ)(VWᵢ\^V).

**Joining the heads.** The h outputs (dₖ numbers each per token) are concatenated into h × dₖ = d_model numbers and multiplied by W^O (d_model × d_model): MultiHead(Q, K, V) = Concat(head₁, …, head_h) W^O. The token width stays d_model, so layers stack and residuals add.

**Sizes.** Original Transformer: d_model = 512, h = 8, dₖ = 64. BERT-base: 768, 12, 64. Total weights 4 × d_model² whatever h is (1,048,576 for 512); scaling uses √dₖ of one head.

**What heads learn.** Studies of BERT (Clark et al. 2019) found heads that attend to the previous or next word, heads linking verbs to objects, heads linking a word to what it refers to; some heads can be removed with little loss.

**Diagram to draw.** At the bottom V, K, Q; above each, h stacked "Linear" boxes; h boxes "Scaled dot-product attention"; one box "Concat"; one box "Linear (W^O)"; output arrow. Write h = 8, dₖ = 64, d_model = 512 beside it.
:::

**E6.** [L6] [num] Explain positional encoding in Transformers: why it is needed, the sinusoidal formula and learned position embeddings. Find PE(2, 0), PE(2, 1) and PE(2, 2) for d_model = 4.

::: answer
**Why it is needed.** Self-attention is permutation equivariant: shuffling the input rows only shuffles the output rows. "dog bites man" and "man bites dog" give "dog" the same vector. A vector that depends only on the position is added to each token embedding: x = embedding + PE(pos), both of size d_model.

**Sinusoidal encoding.** PE(pos, 2i) = sin(pos ÷ 10000^(2i/d)) and PE(pos, 2i + 1) = cos(pos ÷ 10000^(2i/d)), with i the pair number. Values stay between −1 and 1; each pair turns at its own speed (wavelengths from 2π to 10000 × 2π), like the hands of a clock; no weights are learned; any position gets a vector; PE(pos + k) is a linear function of PE(pos), which may help attend by relative position.

**Learned embeddings.** A trained table of max length × d_model (BERT-base 512 × 768 = 393,216 weights; GPT-2 small 1024 × 768). Flexible, but there is no row past the maximum length and late positions are trained less. Vaswani et al. found nearly identical results and chose sinusoids for possible extrapolation. Newer models use relative or rotary methods.

**Numerical.**

1. d = 4: pair 0 has divisor 1, pair 1 has divisor 10000^(2/4) = 100.
2. PE(2, 0) = sin 2 = 0.9093.
3. PE(2, 1) = cos 2 = −0.4161 (2 radians is past π/2).
4. PE(2, 2) = sin(2 ÷ 100) = sin 0.02 = 0.0200.

**Answer: PE(2, 0) = 0.9093, PE(2, 1) = −0.4161, PE(2, 2) = 0.0200.**
:::

**E7.** [L7] Explain one Transformer encoder block with its feed-forward network and add and norm.

::: answer
**Two sub-layers.** Multi-head self-attention, where tokens exchange information, then a position-wise feed-forward network, where each token is processed on its own. Each is followed by add and norm: output = LayerNorm(x + Sublayer(x)) in the original (post-norm) Transformer.

**Feed-forward network.** FFN(x) = max(0, xW₁ + b₁)W₂ + b₂. W₁ expands d_model = 512 to d_ff = 2048, ReLU (GELU in BERT and GPT) makes it non-linear, W₂ shrinks back to 512. The same weights are used at every position. It holds about two thirds of a layer's parameters (2,099,712 of 3,152,384).

**Residual connection.** y = x + F(x): the gradient is 1 + F′(x), so it reaches lower blocks unchanged; a block only learns a change.

**Layer normalization.** For one token's d numbers: μ, σ² over the features, (x − μ) ÷ √(σ² + ε), then × γ + β (learned). It keeps the numbers in a steady range as blocks keep adding: [2, 4, 6, 8] → [−1.342, −0.447, 0.447, 1.342].

**Shape.** n tokens × d_model in and out, so blocks stack (N = 6 in the original, 12 in BERT-base).

**Diagram to draw.** x → Multi-head attention → (+, with a skip arrow from x) → Layer norm → Feed-forward (Linear 512 → 2048, ReLU, Linear 2048 → 512) → (+, skip arrow) → Layer norm → output, with "× N" beside the block.
:::

**E8.** [L8] Explain the tokenization techniques BPE, WordPiece and SentencePiece with an example of each.

::: answer
**Why subwords.** Word vocabularies leave new spellings out ([UNK]); characters make sequences about 5 times longer. Subwords keep frequent words whole and build rare ones from pieces.

**BPE (Sennrich et al. 2016).** Start from characters with an end mark; repeatedly merge the most frequent adjacent pair and save the merge rule; stop at the chosen vocabulary size. New words are cut by applying the rules in order. Example: corpus saree ×5, sari ×4, sarees ×2, share ×3: merges a + r (14), s + ar (11), e + `_` (8), sar + e (7); "sareeee" → sare e e e`_` (4 tokens). GPT-2 uses byte-level BPE, so any script can be encoded.

**WordPiece (BERT).** Builds a vocabulary like BPE but merges the pair with the best likelihood score count(ab) ÷ (count(a) × count(b)); word-internal pieces carry ##; words are cut by longest match. Example: "sarees" → saree ##s. About 30,000 pieces in BERT-base.

**SentencePiece (Kudo and Richardson 2018).** Trains on raw text with the space as the symbol ▁, so no language-specific splitting and exact recovery of the text; learns pieces with BPE or the unigram method (start big, prune pieces that lower the likelihood least, tokenize with the most probable split). Example: "mari saadi phaati" → ▁mari ▁saa di ▁phaa ti (illustrative). Used in T5 and ALBERT; suits Gujarati and Hindi.

**Comparison.** BPE: frequency, merge rules. WordPiece: likelihood score, ##. SentencePiece: raw text, ▁, BPE or unigram.
:::

**E9.** [L1] [num] Explain the limitations of the bag-of-words representation. Riya's review A = "not good not at all" is counted over the vocabulary [not, good, at, all] and review B = "good". Find their cosine similarity.

::: answer
**What bag-of-words keeps.** Each text becomes a count vector of length V; a collection becomes a document-term matrix. It works for topic labels and spam, which depend on which words occur.

**Limit 1: no word order.** "the saree is good not bad" and "the saree is bad not good" give identical vectors; negation and who-did-what are lost.

**Limit 2: sparse, huge vectors.** With 10,000 words a 20-word review is 99.8% zeros; a weight must be learned for every rare column.

**Limit 3: no meaning.** "good saree" and "nice sari" share no column and have cosine 0, though they mean the same.

**Limit 4: fixed vocabulary.** "sareeee" or a Gujarati word has no column: out-of-vocabulary.

**Fixes.** Word pairs as columns help a little but grow the columns to V². The real fixes: embeddings (meaning), recurrent networks and attention (order), subword tokens (new words).

**Numerical.**

1. A = [2, 1, 1, 1] (not twice, good, at, all), B = [0, 1, 0, 0].
2. A · B = 1; |A| = √(4 + 1 + 1 + 1) = √7 ≈ 2.646; |B| = 1.
3. cos = 1 ÷ √7 ≈ 0.378. A counter sees these as fairly similar, though A is a complaint and B is praise; Riya's +1/−1 word scorer gave both +1.

**Answer: cosine similarity = 0.378.**
:::

**E10.** [L8] [num] Explain how WordPiece chooses merges and how the unigram method chooses a split. In a corpus count(##r) = 14, count(##e) = 17, count(##s) = 2; the pair ##r ##e is seen 10 times and ##e ##s 2 times. Find both WordPiece scores. With P(sare) = 0.1, P(e) = 0.2 and P(saree) = 0.01, which split does unigram choose for "saree"?

::: answer
**WordPiece.** Like BPE it starts from characters (inner pieces marked ##) and merges pairs, but it merges the pair that most increases the likelihood of the training data. The Hugging Face course writes this as score(a, b) = count(ab) ÷ (count(a) × count(b)): a pair is preferred when its parts seldom appear apart. BPE would simply take the most frequent pair.

**Unigram.** Each piece has a probability; a split is treated as independent pieces, so its probability is the product. Training starts from a large candidate vocabulary and repeatedly removes the pieces whose removal lowers the corpus likelihood least. To tokenize, it picks the most probable split. SentencePiece offers it beside BPE.

**Numerical.**

1. score(##r, ##e) = 10 ÷ (14 × 17) = 10 ÷ 238 = 0.042.
2. score(##e, ##s) = 2 ÷ (17 × 2) = 2 ÷ 34 = 0.059.
3. WordPiece merges ##e ##s, the rarer pair; BPE would merge ##r ##e (seen 10 times).
4. Unigram: sare + e = 0.1 × 0.2 = 0.02; saree alone = 0.01; it chooses sare + e.

**Answer: scores 0.042 (##r ##e) and 0.059 (##e ##s), so WordPiece merges ##e ##s; unigram splits "saree" as sare + e (0.02 against 0.01).**
:::

## Section F · Long answers (6 marks)

**F1.** [L1] Compare bag-of-words and n-gram language models. List their limitations and say which later idea removes each one.

::: answer
**Bag-of-words.** A text as a count vector over the vocabulary; order is thrown away. Used with Naive Bayes or logistic regression for classification.

**n-gram language model.** Gives a probability to the next word from the previous n − 1 words (Markov assumption), with MLE counts C(wᵢ₋₁ wᵢ) ÷ C(wᵢ₋₁); scores sentences by the chain rule; measured by perplexity.

**What each keeps.**

| Point | Bag-of-words | n-gram model |
|---|---|---|
| Task | Represent a whole text | Predict the next word |
| Order | None | Only the last n − 1 words |
| Output | Count vector of length V | Probability table |
| Main use | Classification | Language modelling, keyboards, early speech and MT |

**Shared limitations and their fixes.**

| Limitation | Shows up as | Fixed by |
|---|---|---|
| No meaning or similarity | "saree" and "sari" share nothing | Dense word embeddings |
| Sparsity | 99.8% zeros; 10¹² possible trigrams, zero counts | Embeddings plus neural models that generalise |
| No long-range context | Bag: no order at all; n-gram: blind beyond n − 1 words | RNNs, then attention and Transformers |
| Fixed vocabulary | Unknown words become [UNK]; smoothing cannot help | Subword tokenizers (BPE, WordPiece, SentencePiece) |

**Smoothing is a patch.** Add-one gives unseen pairs a little probability but takes it from seen pairs (P(tea | like) from 2/3 to 3/9) and still guesses from short windows.

**Diagram to draw.** A document-term matrix with two reviews in different word orders giving identical rows, and a bigram table with the zero cells shaded.
:::

**F2.** [L2] [num] Explain how word2vec skip-gram with negative sampling learns word embeddings. Include the loss. For a target vector w = [1, 2], a true context vector c₊ = [2, 0.5] and one negative c₋ = [1, −1], find the loss.

::: answer
**Self-supervised task.** Slide a window over raw text; for each centre word, every word within k positions is a positive (word, context) pair. "red silk saree for wedding" with window 2 gives 2 + 3 + 4 + 3 + 2 = 14 pairs.

**Two vectors per word.** Each word has a target vector w and a context vector c. The model scores a pair by the dot product and turns it into a probability with the sigmoid: P(+ | w, c) = σ(w · c).

**Negative sampling.** If training only raised scores, all vectors would collapse together. So for each true pair a few random words (say "invoice", "GST") are drawn as negatives, and their scores are pushed down.

**Loss.** L = −ln σ(w · c₊) − Σ ln σ(−w · c₋), minimised by gradient descent. It moves "saree" towards the contexts of "silk" and "wedding" and away from "invoice". Words that share contexts receive the same nudges, so "saree" and "sari" end up close: the distributional hypothesis at work.

**After training.** Keep w (or w + c) as the embedding: short, dense, static. CBOW is the mirror task (average the context to predict the centre).

**Numerical.**

1. w · c₊ = 1 × 2 + 2 × 0.5 = 3; σ(3) = 1 ÷ (1 + e⁻³) ≈ 0.953.
2. w · c₋ = 1 − 2 = −1; σ(−w · c₋) = σ(1) ≈ 0.731.
3. L = −ln 0.953 − ln 0.731 ≈ 0.049 + 0.313 = 0.362.
4. Training lowers L by raising w · c₊ and lowering w · c₋.

**Diagram to draw.** Five word boxes with the centre shaded and arrows to the two words on each side labelled "predict"; one random word below with a crossed arrow labelled "negative".

**Answer: L = 0.362.**
:::

**F3.** [L3] [num] Draw and explain an LSTM cell with its equations. Why does it suffer less from vanishing gradients? For input size 100 and hidden size 128 (one bias vector per block), count the weights of an RNN, an LSTM and a GRU layer.

::: answer
**Cell state.** An LSTM adds a cell state cₜ, a memory belt with only a multiply and an add on it.

**Gates (sigmoids, 0 to 1).** Forget fₜ = σ(U_f hₜ₋₁ + W_f xₜ); input iₜ = σ(U_i hₜ₋₁ + W_i xₜ); output oₜ = σ(U_o hₜ₋₁ + W_o xₜ). Candidate gₜ = tanh(U_g hₜ₋₁ + W_g xₜ).

**Updates.** cₜ = fₜ ⊙ cₜ₋₁ + iₜ ⊙ gₜ; hₜ = oₜ ⊙ tanh(cₜ). Forget erases, input writes, output shows. Example: cₜ₋₁ = 2, f = 0.9, i = 0.2, g = 0.5, o = 0.8 gives cₜ = 1.9 and hₜ = 0.765.

**Why less vanishing.** Along the belt, one step back multiplies the gradient by about fₜ, which the network can learn to keep near 1 when a word matters: 0.99⁵⁰ ≈ 0.605, against 0.9⁵⁰ ≈ 0.005 through a plain tanh RNN. The path is additive, not a chain of squashing functions. It still forgets over very long texts and still reads sequentially.

**Diagram to draw.** A horizontal line across the top for cₜ with × (forget) and + (input × candidate); below, three σ boxes (f, i, o) and one tanh box (g), all fed by hₜ₋₁ and xₜ; on the right tanh(cₜ) × oₜ gives hₜ.

**Numerical.**

1. One block: h × (h + x) + h = 128 × 228 + 128 = 29,184 + 128 = 29,312.
2. RNN: 1 block = 29,312.
3. LSTM: 4 blocks (f, i, o, g) = 117,248.
4. GRU: 3 blocks (z, r, candidate) = 87,936.

**Answer: RNN 29,312; LSTM 117,248; GRU 87,936.**
:::

**F4.** [L4] [num] With a numerical example, show what goes wrong in attention without the √dₖ scaling. Take dₖ = 64 and raw scores [16, 8, 0].

::: answer
**Variance argument.** If the entries of q and k have mean 0 and variance 1, then q · k = Σ qₘkₘ is a sum of dₖ terms of variance 1, so it has variance dₖ and typical size √dₖ: 8 for dₖ = 64, about 22.6 for 512.

**Effect on softmax.** Large score gaps push softmax towards one-hot: one word gets almost all the weight. There the slope of softmax, p(1 − p), is nearly 0, so almost no gradient flows back to W_Q and W_K and learning stalls.

**The fix.** Divide every score by √dₖ, bringing the typical size back to about 1. The ranking stays the same; only the sharpness changes. (Dividing by dₖ would over-flatten; dividing by n is wrong.)

**Numerical.**

1. Without scaling: p₁ = 1 ÷ (1 + e⁻⁸ + e⁻¹⁶) ≈ 0.99966; the others ≈ 0.00034 and 0.0000001. Slope p₁(1 − p₁) ≈ 0.00034.
2. Divide by √64 = 8: scores [2, 1, 0]; e² = 7.389, e¹ = 2.718, e⁰ = 1, sum 11.107; weights [0.665, 0.245, 0.090]. Slope 0.665 × 0.335 ≈ 0.223.
3. The slope is about 660 times larger with scaling; the first word still ranks first.

**Diagram to draw.** Two bar charts of the same scores: unscaled nearly one-hot, scaled soft.

**Answer: unscaled weights [0.99966, 0.00034, 0.0000001] with slope 0.00034; scaled weights [0.665, 0.245, 0.090] with slope 0.223.**
:::

**F5.** [L5] [num] Explain self-attention and compute one head by hand. Tokens "saree was torn" have X = [[1, 0], [0, 1], [1, 1]], W^Q = [[1, 1], [0, 1]], W^K = [[1, 0], [1, 1]], W^V = [[1, 0], [0, 2]], dₖ = 2. Find the attention weights and the output for the query of "torn".

::: answer
**Self-attention.** Q = XW^Q, K = XW^K, V = XW^V all come from the same sequence. Each token's query is compared with every key (its own included), the scores are scaled by √dₖ, softmax gives weights that add up to 1, and the output is the weighted sum of the values. All n rows are computed at once (an n × n grid), unlike an RNN.

**Contrast with cross-attention.** There the queries come from the decoder and the keys and values from the encoder output.

**Numerical.**

1. Q = XW^Q = [[1, 1], [0, 1], [1, 2]]; K = XW^K = [[1, 0], [1, 1], [2, 1]]; V = XW^V = [[1, 0], [0, 2], [1, 2]].
2. Query of "torn": q₃ = [1, 2]. Scores: q₃ · k₁ = 1, q₃ · k₂ = 3, q₃ · k₃ = 4.
3. Divide by √2: [0.707, 2.121, 2.828].
4. Softmax: e-values 2.028, 8.342, 16.92, sum 27.29; weights [0.074, 0.306, 0.620].
5. Output = 0.074 × [1, 0] + 0.306 × [0, 2] + 0.620 × [1, 2] = [0.694, 1.851].

**Diagram to draw.** The three tokens as a top row (queries) and a bottom row (keys), with lines from "torn" to each, thicker for larger weights.

**Answer: weights [0.074, 0.306, 0.620]; output of "torn" [0.694, 1.851].**
:::

**F6.** [L6] [num] Show that attention alone ignores word order and that adding positions fixes it. Use dog = [1, 0], bites = [0, 1], man = [1, 1], identity W^Q = W^K = W^V, dₖ = 2, and position vectors p_pos = [sin pos, cos pos] for pos = 0, 1, 2. Find the output for "dog" in "dog bites man" and in "man bites dog", without and with positions.

::: answer
**Permutation equivariance.** Self-attention compares a query with a set of keys and averages a set of values; it has no notion of position. Shuffling the input rows only shuffles the output rows, so "dog" gets the same vector wherever it stands.

**The fix.** Add a position vector to each embedding: x = embedding + p_pos. The original Transformer uses sines and cosines of different speeds; BERT and GPT-2 learn a table. Adding the plain position number would drown the word's meaning (position 500 adds 500), so small, bounded values are used.

**Numerical without positions.**

1. "dog bites man", query dog = [1, 0]: scores with dog, bites, man are 1, 0, 1; scaled [0.707, 0, 0.707].
2. Weights [0.401, 0.198, 0.401]; output 0.401 × [1, 0] + 0.198 × [0, 1] + 0.401 × [1, 1] = [0.802, 0.599].
3. "man bites dog": the same keys and values in another order, so the same weights and the same output [0.802, 0.599].

**Numerical with positions.**

4. p₀ = [0, 1], p₁ = [0.841, 0.540], p₂ = [0.909, −0.416].
5. "dog bites man": dog becomes [1, 1], bites [0.841, 1.540], man [1.909, 0.584]; "dog" outputs [1.290, 1.032].
6. "man bites dog": man becomes [1, 2], bites [0.841, 1.540], dog [1.909, −0.416]; "dog" outputs [1.696, 0.060].

**Answer: without positions "dog" gives [0.802, 0.599] in both sentences; with positions [1.290, 1.032] in "dog bites man" and [1.696, 0.060] in "man bites dog".**
:::

**F7.** [L7] [num] Explain residual connections and layer normalization in a Transformer, and the difference between post-norm and pre-norm. For a 12-block stack, find the gradient left at block 1 of a plain stack where each block multiplies it by 0.5, the number of paths in a residual stack, and the layer norm of x = [3, 3, 5, 5] with γ = 2 and β = 1.

::: answer
**Why deep stacks break.** The gradient must flow from the top block to the bottom one. In a plain stack each block multiplies it by its own factor, so it vanishes (or explodes) with depth, as in an RNN over time.

**Residual connections.** y = x + F(x). The gradient is 1 + F′(x): a straight road through every block. L blocks give 2ᴸ paths, including one that skips every block. A block only learns a change; with F(x) = 0 it passes x on. Every sub-layer must output d_model numbers so that the addition works.

**Layer normalization.** Every block adds, so without a norm the spread of the numbers grows (about √2 per block, 64 times after 12). Layer norm, for one token: μ = Σx ÷ d, σ² = Σ(x − μ)² ÷ d, then γ ⊙ (x − μ) ÷ √(σ² + ε) + β, with 2 × d_model learned parameters. It does not depend on the batch.

**Post-norm and pre-norm.** Post-norm (2017 Transformer, BERT): LN(x + F(x)); deep stacks often need a learning-rate warm-up. Pre-norm (GPT-2 and later): x + F(LN(x)) with a final LN; the residual road passes no norm, so deep stacks train more stably.

**Numerical.**

1. Plain stack: 0.5¹² ≈ 0.000244 reaches block 1.
2. Residual stack: 2¹² = 4,096 paths.
3. Layer norm: μ = 16 ÷ 4 = 4; deviations −1, −1, 1, 1; σ² = 1; normalized [−1, −1, 1, 1]; × 2 + 1 = [−1, −1, 3, 3].

**Diagram to draw.** Two small towers. Post: x → F → + → LN. Pre: x → LN → F → +, with the skip arrow from x going round LN and F.

**Answer: 0.000244 of the gradient reaches block 1; 4,096 paths; layer norm output [−1, −1, 3, 3].**
:::

**F8.** [L8] [num] Explain the BPE algorithm. On the corpus saree ×5, sari ×4, sarees ×2, share ×3 (end mark `_`), run four merges, give the vocabulary size, and tokenize the new words "sareeee" and "saari".

::: answer
**Algorithm (Sennrich, Haddow and Birch 2016).**

1. Split every word into characters with an end-of-word mark.
2. Count adjacent pairs, weighted by word frequency.
3. Merge the most frequent pair everywhere and save it as a merge rule.
4. Recount and repeat until the vocabulary reaches the chosen size. Each merge adds exactly one symbol: c + k after k merges.

**Tokenizing new text.** Split into characters and apply the saved rules in the order they were learned. Nothing becomes [UNK]; at worst a word falls back to characters (bytes in GPT-2).

**Numerical.**

1. Start: 7 symbols (s, a, r, e, i, h, `_`). Counts a+r 14, s+a 11, r+e 10, e+`_` 8, e+e 7.
2. Merge 1: a + r → ar (14). Merge 2: s + ar → sar (11).
3. Recount: e+`_` = 8, sar+e = 7, e+e = 7. Merge 3: e + `_` → e`_` (8).
4. Recount: sar+e = 5 + 2 = 7 (ar+e has only 3, from share). Merge 4: sar + e → sare (7).
5. Corpus: `sare e_` (×5), `sar i _` (×4), `sare e s _` (×2), `s h ar e_` (×3). Vocabulary 7 + 4 = 11.
6. "sareeee": `s a r e e e e _` → `s ar e e e e _` → `sar e e e e _` → `sar e e e e_` → `sare e e e_`: 4 tokens.
7. "saari": `s a a r i _` → `s a ar i _`; rule 2 needs s next to ar, which never happens: 5 tokens.

**Answer: merges ar (14), sar (11), e_ (8), sare (7); vocabulary 11; "sareeee" gives 4 tokens and "saari" 5 tokens.**
:::

## Section G · Long answers (7 marks)

**G1.** [L1] [num] Explain n-gram language models: the chain rule, the Markov assumption, maximum likelihood estimates, smoothing and perplexity, and their limitations. Corpus: "silk saree", "silk saree", "cotton saree", "silk dupatta". With ⟨s⟩ and ⟨/s⟩, find P(⟨s⟩ silk saree ⟨/s⟩) and its perplexity, show what happens to "cotton dupatta", and find its add-one probability (V = 5) and perplexity.

::: answer
**Chain rule.** P(w₁ … wₙ) = P(w₁) × P(w₂ | w₁) × … × P(wₙ | w₁ … wₙ₋₁). Long histories cannot be counted.

**Markov assumption.** Keep only the last n − 1 words: bigram P(wᵢ | wᵢ₋₁). ⟨s⟩ starts each sentence and ⟨/s⟩ ends it, so the probabilities of all sentences add up to 1.

**MLE.** P(wᵢ | wᵢ₋₁) = C(wᵢ₋₁ wᵢ) ÷ C(wᵢ₋₁): each row of the bigram table adds to 1. In practice log probabilities are added to avoid underflow.

**Smoothing.** Unseen pairs get 0 under MLE. Add-one: (C + 1) ÷ (C(prev) + V). Others: add-k, interpolation, backoff, Kneser-Ney.

**Perplexity.** PP = P(w₁ … w_N)^(−1/N), N counting ⟨/s⟩; lower is better; infinite when any factor is 0; measured on unseen text.

**Limitations.** Sparsity (Vⁿ possible n-grams), short memory, no similarity between words, fixed vocabulary.

**Numerical.**

1. Counts: C(⟨s⟩) = 4, C(silk) = 3, C(cotton) = 1, C(saree) = 3, C(dupatta) = 1.
2. P(silk | ⟨s⟩) = 3/4; P(saree | silk) = 2/3; P(⟨/s⟩ | saree) = 3/3 = 1. Product = 3/4 × 2/3 × 1 = 1/2.
3. Perplexity, N = 3: (1/2)^(−1/3) = 2^(1/3) ≈ 1.260.
4. "cotton dupatta": P(dupatta | cotton) = 0/1 = 0, so the sentence gets probability 0 and infinite perplexity, though both words are known.
5. Add-one, V = 5 (silk, cotton, saree, dupatta, ⟨/s⟩): P(cotton | ⟨s⟩) = (1 + 1) ÷ (4 + 5) = 2/9; P(dupatta | cotton) = (0 + 1) ÷ (1 + 5) = 1/6; P(⟨/s⟩ | dupatta) = (1 + 1) ÷ (1 + 5) = 1/3.
6. Product = 2/9 × 1/6 × 1/3 = 2/162 = 1/81 ≈ 0.0123; perplexity 81^(1/3) ≈ 4.327.

**Diagram to draw.** The bigram table (rows ⟨s⟩, silk, cotton, saree, dupatta; columns silk, cotton, saree, dupatta, ⟨/s⟩) with counts, the zero cell "cotton → dupatta" shaded.

**Answer: P(⟨s⟩ silk saree ⟨/s⟩) = 1/2, perplexity 1.260; "cotton dupatta" gets 0 (infinite perplexity) without smoothing and 1/81 = 0.0123 with add-one, perplexity 4.327.**
:::

**G2.** [L2] [num] Give an overview of word embeddings: the distributional hypothesis, co-occurrence vectors, word2vec, GloVe, cosine similarity, analogies, and static versus contextual embeddings. Over the contexts (silk, wedding, wear, GST, payment) the co-occurrence rows are saree = [4, 3, 3, 0, 0], sari = [3, 2, 2, 0, 0], lehenga = [1, 4, 2, 0, 0] and invoice = [0, 0, 0, 3, 4]. Find the cosine of saree with each of the other three.

::: answer
**The problem.** One-hot vectors (and bag-of-words columns) make every pair of words equally unrelated (cosine 0) and are as long as the vocabulary.

**Distributional hypothesis.** Words in similar contexts have similar meanings (Firth). Count each word's neighbours inside a window to get a co-occurrence row; weighting with tf-idf or PPMI stops common words like "for" from dominating.

**Dense embeddings.** Short vectors (50 to 300 numbers) in an embedding table of V × d (50,000 × 300 = 15,000,000 numbers). Dimensions have no single meaning; the pattern does.

**word2vec (Mikolov et al. 2013).** Skip-gram predicts context words from the centre word, P(+ | w, c) = σ(w · c), with negative sampling; CBOW predicts the centre from the averaged context. Prediction-based, local windows.

**GloVe (Pennington et al. 2014).** Count-based: fit wᵢ · cⱼ + bᵢ + bⱼ ≈ log Xᵢⱼ on the global co-occurrence matrix. **fastText** adds character n-grams, so new spellings get vectors.

**Cosine and analogies.** cos = (A · B) ÷ (|A| × |B|) compares directions and ignores frequency. king − man + woman ≈ queen for some relations; embeddings also copy biases of the text.

**Static and contextual.** Static: one vector per word ("bank" blended). Contextual (ELMo, BERT): one per occurrence, from the whole sentence.

**Numerical.** |saree| = √34 ≈ 5.831.

1. sari: dot 12 + 6 + 6 = 24; |sari| = √17 ≈ 4.123; cos = 24 ÷ 24.04 ≈ 0.998.
2. lehenga: dot 4 + 12 + 6 = 22; |lehenga| = √21 ≈ 4.583; cos = 22 ÷ 26.72 ≈ 0.823.
3. invoice: dot 0; cos = 0.
4. The clothing words point the same way and the money word is at right angles: the meaning came only from counting neighbours.

**Diagram to draw.** A word map with a clothes cluster and a money cluster, dashed lines from the origin, and the analogy parallelogram.

**Answer: cos(saree, sari) = 0.998, cos(saree, lehenga) = 0.823, cos(saree, invoice) = 0.000.**
:::

**G3.** [L3] [num] Explain the motivation for the attention mechanism: the RNN encoder-decoder, its context vector bottleneck, and how Bahdanau attention removes it. A decoder step gives the encoder states h₁ = [1, 0], h₂ = [0, 1], h₃ = [1, 1] the scores [2, 1, 0]. Find the attention weights and the context vector. How many numbers per word does a 512-number context vector hold for 10 and for 100 input words?

::: answer
**RNN encoder-decoder (Sutskever et al. 2014; Cho et al. 2014).** An encoder RNN reads the Gujarati "saadi phaati gayi"; its last hidden state is the context vector c. A decoder RNN starts from c and writes "your saree is torn".

**The bottleneck.** c has a fixed size whatever the input length, so long inputs lose detail; translation quality fell as sentences got longer. The RNN also forgets early words (vanishing gradient) and works sequentially.

**Attention (Bahdanau, Cho and Bengio 2014).** Keep every encoder state h₁ … hₙ. At each decoder step:

1. score each encoder state against the decoder's current state;
2. turn the scores into weights with softmax (positive, adding to 1);
3. use the weighted sum c = Σ αⱼ hⱼ as a fresh context for this step.

Each output word can look straight at the input words it needs (alignment), every input word is one step away, and no single box must hold everything.

**Where it led.** Lecture 4's scaled dot-product attention is the same idea with q · k scores; the Transformer drops the RNN altogether, removing sequential processing.

**Numerical.**

1. e² = 7.389, e¹ = 2.718, e⁰ = 1; sum 11.107.
2. Weights [0.665, 0.245, 0.090].
3. Context = 0.665 × [1, 0] + 0.245 × [0, 1] + 0.090 × [1, 1] = [0.755, 0.335].
4. Bottleneck: 512 ÷ 10 = 51.2 and 512 ÷ 100 = 5.12 numbers per word; with attention the decoder can look at 100 × 512 = 51,200 numbers.

**Diagram to draw.** Encoder boxes with all states kept; from one decoder box, lines to every encoder state labelled 0.665, 0.245, 0.090, joining at a "weighted sum" circle.

**Answer: weights [0.665, 0.245, 0.090]; context [0.755, 0.335]; 51.2 numbers per word for 10 words and 5.12 for 100.**
:::

**G4.** [L4] [num] Explain scaled dot-product attention with the "torn" example. In "the blouse that came with the saree was torn", toy features give the query of "torn" raw scores of 4 with "blouse", 2 with "saree", 1 with each of "came", "was" and "torn", and 0 with each of the four small words, with dₖ = 4. The values are blouse [1, 0, 0], saree [0, 1, 0] and every other word [0, 0, 1]. Find the weights of blouse, saree, came and "the", and the output of "torn".

::: answer
**Problem.** The nearest noun to "torn" is "saree", but the torn thing is the blouse, six words back. "torn" must look at every word at once and pick the right one.

**Query, key, value.** Each word makes q = xW_Q (what it looks for), k = xW_K (what it offers), v = xW_V (what it hands over). Query and key share the length dₖ.

**Scores.** q · k for every key; a word also scores itself. In matrix form QKᵀ gives every query against every key (n × n).

**Scaling.** Divide by √dₖ, because q · k has variance dₖ; large scores make softmax one-hot with almost no gradient.

**Softmax.** Each row becomes weights between 0 and 1 that add up to 1; only differences between scores matter.

**Weighted sum.** Output = Σ αⱼ vⱼ; in matrix form softmax(QKᵀ ÷ √dₖ) V. An optional mask sets forbidden scores to −∞.

**Numerical.**

1. Scaled by √4 = 2: blouse 2, saree 1, came, was, torn 0.5, the four small words 0.
2. e² = 7.389, e¹ = 2.718, e^0.5 = 1.649, e⁰ = 1; sum = 7.389 + 2.718 + 3 × 1.649 + 4 × 1 = 19.054.
3. Weights: blouse 7.389 ÷ 19.054 = 0.388; saree 0.143; came (and was, torn) 0.087; "the" (each small word) 0.052.
4. Output = [0.388, 0.143, 1 − 0.388 − 0.143] = [0.388, 0.143, 0.470]: "torn" carries far more blouse than saree, so Meera replaces the blouse, not the saree.

**Diagram to draw.** The sentence in a row with lines from "torn" to each word labelled with its weight, and the five-box diagram MatMul, Scale, Mask, SoftMax, MatMul.

**Answer: weights blouse 0.388, saree 0.143, came 0.087, the 0.052; output of "torn" [0.388, 0.143, 0.470].**
:::

**G5.** [L5] [num] Explain self-attention and cross-attention in an encoder-decoder Transformer, with the shapes of Q, K, V and the weight grids, and how multi-head attention is applied to both. A Gujarati message of n = 4 tokens is answered by an English reply of m = 5 tokens, with h = 8 heads and d_model = 512. Find the attention weights per head and for all heads in encoder self-attention, decoder masked self-attention (allowed cells) and cross-attention, and the projection weights of one multi-head block.

::: answer
**Self-attention (encoder).** X is n × d_model; Q = XW^Q, K = XW^K, V = XW^V all from the message. Weights n × n, each row a softmax; output n × d_model.

**Masked self-attention (decoder).** Q, K, V from the reply so far (m tokens); the causal mask leaves m(m + 1)/2 cells; a word cannot see later words.

**Cross-attention (decoder).** Q = YW^Q from the decoder, K = HW^K and V = HW^V from the encoder output H. Weights m × n (need not be square); output m rows of d_model. Keys and values always come in pairs from the same place. Only encoder-decoder models (original Transformer, T5) have it; BERT and GPT do not.

**Multi-head attention in each.** All three are multi-head: h heads with their own projections of size d_model × dₖ, dₖ = d_model ÷ h = 64; outputs concatenated and multiplied by W^O; scaling by √dₖ of one head. The same 4 × d_model² weights per block, whatever h is.

**Numerical.**

1. Encoder self-attention: 4 × 4 = 16 per head; 8 × 16 = 128 in all.
2. Decoder masked self-attention: 5 × 6 ÷ 2 = 15 allowed per head; 8 × 15 = 120 in all.
3. Cross-attention: 5 × 4 = 20 per head; 8 × 20 = 160 in all.
4. Projection weights of one multi-head block: 4 × 512² = 1,048,576 (biases ignored).

**Diagram to draw.** Two rows of tokens for self-attention (same sentence top and bottom); English reply on top and Gujarati message below for cross-attention, labelled "Q from decoder", "K, V from encoder"; the multi-head block (Linear × h, attention × h, Concat, Linear W^O).

**Answer: encoder self-attention 16 per head and 128 in all; masked self-attention 15 per head and 120 in all; cross-attention 20 per head and 160 in all; 1,048,576 projection weights per block.**
:::

**G6.** [L6] [num] Draw and explain the Transformer encoder-decoder architecture. For the original model (N = 6 layers per stack, d_model = 512, h = 8), count the multi-head attention blocks, the heads and the attention projection weights (biases ignored). How many cells of a 5-token causal mask are allowed and blocked?

::: answer
**Purpose.** A sequence-to-sequence model built only from attention and feed-forward layers (Vaswani et al. 2017), first for translation: Gujarati message in, English reply out.

**Input.** Token embeddings (d_model = 512) plus positional encodings, at the bottom of both stacks.

**Encoder (N = 6 layers).** Each layer: multi-head self-attention, add and norm, position-wise feed-forward network, add and norm. The whole input is read at once; every layer keeps n × d_model. The last layer's output (the memory) goes to every decoder layer.

**Decoder (N = 6 layers).** Each layer: masked multi-head self-attention, add and norm; multi-head cross-attention (queries from the decoder, keys and values from the encoder), add and norm; feed-forward, add and norm. On top: a linear layer with one output per vocabulary word and a softmax giving next-token probabilities.

**Training and use.** Training feeds the target shifted right (⟨s⟩ y₁ … yₙ₋₁) with teacher forcing and a causal mask, so all positions train in one pass. At test time decoding is auto-regressive: predict a token, append it, repeat until ⟨/s⟩; the encoder runs once.

**Families.** BERT keeps the encoder, GPT the decoder without cross-attention, T5 both.

**Diagram to draw.** Left column: Inputs → Input embedding → ⊕ positional encoding → box "N×" (Multi-head attention, Add and norm, Feed-forward, Add and norm). Right column: Outputs (shifted right) → Output embedding → ⊕ positional encoding → box "N×" (Masked multi-head attention, Add and norm, Multi-head attention, Add and norm, Feed-forward, Add and norm) → Linear → Softmax → Output probabilities. An arrow from the top of the encoder into the decoder's middle attention, labelled "K, V".

**Numerical.**

1. Attention blocks = N × 1 + N × 2 = 6 + 12 = 18.
2. Heads = 18 × 8 = 144.
3. Projection weights = 18 × 4 × 512² = 18 × 1,048,576 = 18,874,368.
4. Causal mask, n = 5: allowed 5 × 6 ÷ 2 = 15; blocked 5 × 4 ÷ 2 = 10.

**Answer: 18 attention blocks, 144 heads, 18,874,368 attention weights; 15 cells allowed and 10 blocked.**
:::

**G7.** [L7] [num] Describe the feed-forward network of a Transformer (formula, sizes, activation, why position-wise) and where it sits in the block. For the original model (d_model = 512, d_ff = 2048, h = 8), find the FFN parameters, the parameters of one encoder layer (attention with biases, FFN, two layer norms) and the FFN's share. Compare ReLU and GELU at x = −1 and x = 2, given Φ(−1) = 0.1587 and Φ(2) = 0.9772.

::: answer
**Formula.** FFN(x) = max(0, xW₁ + b₁)W₂ + b₂: expand d_model → d_ff, activation, shrink d_ff → d_model.

**Sizes.** Original: 512 → 2048 → 512 (d_ff = 4 × d_model). BERT-base: 768 → 3072 → 768.

**Activation.** Without it, xW₁W₂ would be one linear map. The original uses ReLU(x) = max(0, x); BERT and GPT use GELU(x) = x × Φ(x), a smooth version that lets small negative values through.

**Position-wise.** The same W₁, b₁, W₂, b₂ at every position, applied separately; no mixing between tokens (that is attention's job). Each layer has its own FFN. It holds about two thirds of a layer's parameters and is often read as a memory of facts.

**Where it sits.** After the attention sub-layer, inside add and norm: LN(x + FFN(x)) in post-norm, x + FFN(LN(x)) in pre-norm.

**Numerical.**

1. FFN = 512 × 2048 + 2048 + 2048 × 512 + 512 = 1,048,576 + 2,048 + 1,048,576 + 512 = 2,099,712.
2. Attention with biases = 4 × 512² + 4 × 512 = 1,050,624.
3. Two layer norms = 2 × (512 + 512) = 2,048.
4. Encoder layer = 1,050,624 + 2,099,712 + 2,048 = 3,152,384; FFN share = 2,099,712 ÷ 3,152,384 = 0.666, about 66.6%.
5. ReLU(−1) = 0, GELU(−1) = −1 × 0.1587 = −0.1587; ReLU(2) = 2, GELU(2) = 2 × 0.9772 = 1.9544.

**Diagram to draw.** One token vector of 512 cells → a wide bar of 2048 cells (with ReLU marked) → 512 cells, repeated identically for every position.

**Answer: FFN 2,099,712; encoder layer 3,152,384; FFN share 66.6%; GELU(−1) = −0.1587 and GELU(2) = 1.9544 against ReLU 0 and 2.**
:::

**G8.** [L8] [num] Compare masked and causal language modeling, with examples of models. For a 128-token passage find the number of predictions of each; for 1,000 tokens give BERT's chosen, [MASK], random and unchanged counts; and find the loss at one position when the true token gets probability 0.62 and when it gets 0.05.

::: answer
**Self-supervised pretraining.** Part of the text is hidden and the model predicts it; the text is its own label, so no human labelling is needed.

**Masked language modeling (BERT, RoBERTa).** Choose 15% of tokens; of these 80% become [MASK], 10% a random token, 10% stay unchanged (because [MASK] never appears in real use). Predict them from both sides; the loss is only at chosen positions. Encoder, no causal mask. Strong at understanding: classification, tagging, extractive QA.

**Causal language modeling (GPT).** Predict each next token from the left side only, P(wₜ | w₁ … wₜ₋₁), with the causal mask; n − 1 predictions per pass. Decoder. Strong at generation, one token at a time.

| Point | MLM | CLM |
|---|---|---|
| Model | Encoder (BERT) | Decoder (GPT) |
| Context | Both sides | Left only |
| Predictions per n tokens | about 0.15n | n − 1 |
| Special token | [MASK] | none |
| Best at | Understanding | Generating |

T5 (encoder-decoder) hides whole spans and writes them back. Rule of thumb: understand with MLM, generate with CLM.

**Loss.** At a predicted position, −ln P(true token); training lowers the average.

**Diagram to draw.** The blouse sentence twice: on top "saree" replaced by [MASK] with arrows into it from both sides (BERT); below, a "?" after "was" with arrows only from the left (GPT).

**Numerical.**

1. 128 tokens: CLM 128 − 1 = 127 predictions; MLM 0.15 × 128 = 19.2, about 19.
2. 1,000 tokens: chosen 150; [MASK] 0.8 × 150 = 120; random 15; unchanged 15.
3. Loss: −ln 0.62 = 0.478; −ln 0.05 = 2.996.

**Answer: 127 CLM predictions against about 19 MLM predictions; 150 chosen, 120 [MASK], 15 random, 15 unchanged; loss 0.478 and 2.996.**
:::
