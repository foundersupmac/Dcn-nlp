# Advanced Natural Language Processing (DSC-M-AIML-484): lecture and practical plan

484T theory, 2 credits, 16 lectures (8 per unit). 484P practical, 2 credits, at least 5 practicals per credit: 16 Colab notebooks planned.

Books: Jurafsky and Martin, Speech and Language Processing, 3rd ed. draft (SLP3); Tunstall, von Werra and Wolf, NLP with Transformers (rev. ed.); Raschka, Build a Large Language Model (From Scratch); Koenigstein, Transformers in Action; Rothman, Transformers for NLP 2e; Chakraborthy, Introduction to LLMs; Alammar and Grootendorst, Hands-On LLMs (484P).

## 484T Unit 1 · Transformer foundations and architecture

Story: Meera's online saree store now gets hundreds of customer messages a day, in English, Hindi and Gujarati. Riya, a data science student, is asked to build a helper that understands them. Each lecture is one idea she needs.

### L1. Why counting words is not enough

- **Syllabus topics:** Limitations of bag-of-words and n-gram models
- **Story beat:** Riya counts words in reviews. "Not good, not at all" and "good" look almost the same to her counter.
- **Key words:** bag-of-words, vocabulary, sparse vector, n-gram, bigram, Markov assumption, sparsity, smoothing, context window
- **Main interactive visual:** Bag-of-words shaker: type two sentences with the same words in a different order and see identical vectors. Bigram counter that builds a probability table from a tiny corpus.
- **Worked example or numerical:** Corpus: "I like tea", "I like coffee", "you like tea". P(like | I) = 2/2 = 1, P(tea | like) = 2/3. With a 10,000-word vocabulary there are 10,000³ = 10¹² possible trigrams, most never seen.
- **Linked practical:** 1.2 Tokenization and encoding in practice
- **Read with:** SLP3 ch 3 (N-gram language models)
- **Exam questions:**
  - [1] What is the Markov assumption?
  - [2] Two limits of bag-of-words.
  - [3 num] Bigram probabilities from a small corpus.
  - [5] Explain why n-gram models fail for long-range meaning, with examples.

### L2. Words as points in space: embeddings

- **Syllabus topics:** Word embeddings overview
- **Story beat:** Riya wants "saree" and "sari" and "lehenga" to sit close together, and "invoice" far away.
- **Key words:** one-hot, dense vector, distributional hypothesis, word2vec, skip-gram, CBOW, GloVe, cosine similarity, analogy, static embedding, contextual embedding
- **Main interactive visual:** 2-D word map: drag words and watch cosine similarity update; an analogy arrow (king − man + woman). A "bank" card that shows why one static vector cannot hold two meanings.
- **Worked example or numerical:** Cosine similarity of [2, 1, 0] and [1, 1, 1] = 3 / (√5 × √3) ≈ 0.775.
- **Linked practical:** 1.7 Inspecting model outputs (hidden states as contextual embeddings)
- **Read with:** SLP3 ch 5 (Embeddings)
- **Exam questions:**
  - [1] State the distributional hypothesis.
  - [2] Skip-gram vs CBOW.
  - [3 num] Cosine similarity of two vectors.
  - [5] Compare one-hot, static and contextual embeddings.

### L3. Reading in order: RNNs, LSTMs, GRUs, and why attention

- **Syllabus topics:** RNN/LSTM/GRU limitations, attention mechanism motivation
- **Story beat:** A customer writes a long complaint; the key word is in the first line. Riya's RNN has forgotten it by the end.
- **Key words:** recurrent network, hidden state, vanishing gradient, exploding gradient, LSTM gates, GRU, sequential processing, encoder-decoder, context vector bottleneck, attention
- **Main interactive visual:** Memory fade: a sentence is read word by word and the first word's strength shrinks at each step. Then attention draws direct lines from the last word back to every word.
- **Worked example or numerical:** If each step keeps 0.9 of the gradient, after 50 steps 0.9⁵⁰ ≈ 0.005 is left.
- **Linked practical:** None directly (sets up 1.7).
- **Read with:** SLP3 ch 14 (RNNs and LSTMs)
- **Exam questions:**
  - [1] What is the vanishing gradient problem?
  - [2] Name the gates of an LSTM.
  - [3] Why is the fixed context vector a bottleneck?
  - [5] Explain the limits of RNN, LSTM and GRU that led to attention.

### L4. Scaled dot-product attention

- **Syllabus topics:** Scaled dot-product attention
- **Story beat:** In "the blouse that came with the saree was torn", which word should "torn" look at?
- **Key words:** query, key, value, dot product, score, softmax, scaling by √dk, attention weights, weighted sum
- **Main interactive visual:** Attention calculator: pick a word as the query, see its scores with every key, the softmax weights as bars, and the output as a blend of values. Turn the √dk scaling off and see softmax become too sharp.
- **Worked example or numerical:** Q = K = [[1, 0], [0, 1]], V = [[1, 2], [3, 4]], dk = 2. Scores / √2 give weights [[0.67, 0.33], [0.33, 0.67]] and outputs [[1.66, 2.66], [2.34, 3.34]].
- **Linked practical:** 1.7 Inspecting attention
- **Read with:** SLP3 ch 7 (Transformers and pretraining); Vaswani et al. 2017
- **Exam questions:**
  - [1] Write the attention formula.
  - [2] Why divide by √dk?
  - [3 num] Attention weights and output for small Q, K, V.
  - [5] Explain scaled dot-product attention step by step.

### L5. Self-attention, cross-attention, many heads

- **Syllabus topics:** Self-attention and cross-attention, multi-head attention
- **Story beat:** Riya's helper must read a Gujarati message (self-attention) and write an English reply that looks back at it (cross-attention).
- **Key words:** self-attention, cross-attention, head, projection matrices WQ WK WV WO, concatenation, dmodel, h, dk
- **Main interactive visual:** Head explorer: eight heads shown as eight coloured line patterns over one sentence; tap a head to see what it attends to.
- **Worked example or numerical:** dmodel = 512, h = 8 heads gives dk = 64. Weights in WQ, WK, WV, WO: 4 × 512 × 512 = 1,048,576 (biases ignored).
- **Linked practical:** 1.7 Inspecting attention (per head)
- **Read with:** SLP3 ch 7; Tunstall et al. ch 3
- **Exam questions:**
  - [1] Self-attention vs cross-attention.
  - [2] Why use many heads?
  - [3 num] dk and parameter count of multi-head attention.
  - [5] Explain multi-head attention with a diagram.

### L6. The Transformer, and where each word sits

- **Syllabus topics:** Transformer encoder-decoder architecture, positional encoding (sinusoidal and learned)
- **Story beat:** "Dog bites man" and "man bites dog" have the same words. Attention alone cannot tell them apart.
- **Key words:** encoder, decoder, encoder stack, masked self-attention, positional encoding, sinusoidal, learned position embedding, sequence length
- **Main interactive visual:** Architecture map you can tap block by block. Position wave chart: sine and cosine stripes for positions 0 to 50.
- **Worked example or numerical:** PE(pos, 2i) = sin(pos / 10000^(2i/d)). For pos = 1, i = 0: sin(1) ≈ 0.8415 and cos(1) ≈ 0.5403.
- **Linked practical:** 1.1 Loading pretrained models (look at the config)
- **Read with:** SLP3 ch 7; Vaswani et al. 2017
- **Exam questions:**
  - [1] Why does a Transformer need positional encoding?
  - [2] Sinusoidal vs learned positions.
  - [3 num] Positional encoding values for given pos and i.
  - [7] Draw and explain the Transformer encoder-decoder architecture.

### L7. Inside each block: feed-forward, residuals, layer norm

- **Syllabus topics:** Feed-forward networks in transformers, residual connections and layer normalization
- **Story beat:** Riya stacks 12 blocks and training breaks. Two small tricks make deep stacks train.
- **Key words:** position-wise feed-forward network, dff, ReLU or GELU, residual connection, layer normalization, pre-norm, post-norm
- **Main interactive visual:** Block stepper: data flows through attention, add and norm, feed-forward, add and norm, with numbers shown at each stage for a 4-number vector.
- **Worked example or numerical:** FFN with dmodel = 512 and dff = 2048: 512 × 2048 + 2048 + 2048 × 512 + 512 = 2,099,712 parameters. Layer norm of [2, 4, 6, 8]: mean 5, values become about [−1.34, −0.45, 0.45, 1.34].
- **Linked practical:** 1.7 Inspecting model outputs
- **Read with:** SLP3 ch 7
- **Exam questions:**
  - [1] What does a residual connection add?
  - [2] Batch norm vs layer norm.
  - [3 num] FFN parameters, or a layer norm by hand.
  - [5] Explain one Transformer block with add and norm.

### L8. Tokens, and what the model learns from

- **Syllabus topics:** Tokenization techniques (BPE, WordPiece, SentencePiece), masked language modeling, causal language modeling
- **Story beat:** Customers write "sareeeee", "saari" and Gujarati words. Riya needs pieces, not whole words. Then she must choose how to train: fill the blank, or guess the next word.
- **Key words:** subword, BPE, merge rule, WordPiece, ##, SentencePiece, unigram, ▁, out-of-vocabulary, MLM, [MASK], CLM, next-token prediction
- **Main interactive visual:** BPE merger: start from letters and press Merge to join the most frequent pair. Two-model toggle: BERT fills blanks, GPT continues text.
- **Worked example or numerical:** BERT masks 15% of tokens: in 200 tokens, 30 are picked; 80% → 24 become [MASK], 10% → 3 random, 10% → 3 unchanged. BPE merges are run by hand on a 4-word corpus.
- **Linked practical:** 1.2 Tokenization and encoding, 1.6 Text generation
- **Read with:** SLP3 ch 2 (Words and tokens), ch 9 (Masked language models)
- **Exam questions:**
  - [1] What is an out-of-vocabulary word?
  - [2] BPE vs WordPiece.
  - [3 num] MLM masking counts, or two BPE merges by hand.
  - [7] Compare masked and causal language modeling with examples of models.

## 484T Unit 2 · Large language models and efficient adaptation

Story: Riya now has to choose a real model for Meera's store, adapt it cheaply, run it within budget, and keep it safe for customers.

### L9. Three families: BERT, GPT and T5

- **Syllabus topics:** Evolution of transformer-based models (BERT, GPT, T5 families), encoder vs decoder vs encoder-decoder architectures
- **Story beat:** Riya needs three jobs done: sort messages, write replies, translate. Which family fits which job?
- **Key words:** encoder-only, decoder-only, encoder-decoder, BERT, RoBERTa, DistilBERT, GPT, T5, text-to-text, model family timeline
- **Main interactive visual:** Timeline of model families, tap a model to see its shape and size. Job matcher: drag a task onto the family that suits it.
- **Worked example or numerical:** Rough size of BERT-base: 12 layers × 12 × 768² ≈ 84.9 M in blocks, plus 30,522 × 768 ≈ 23.4 M in token embeddings, total about 108 M (reported as 110 M).
- **Linked practical:** 1.1 Hugging Face ecosystem (load one of each family)
- **Read with:** SLP3 ch 7, ch 9; Tunstall et al. ch 3
- **Exam questions:**
  - [1] What does T5 mean by text-to-text?
  - [2] Encoder-only vs decoder-only.
  - [3 num] Approximate parameter count of a Transformer.
  - [7] Trace the evolution of BERT, GPT and T5 and compare the three architectures.

### L10. Bigger is different: scaling laws and emergent abilities

- **Syllabus topics:** Scaling laws (data, parameters, compute), emergent abilities in LLMs
- **Story beat:** Riya's manager asks: "If we double the model, does it get twice as good?"
- **Key words:** parameters N, tokens D, compute C, FLOPs, power law, compute-optimal, Chinchilla, emergent ability, in-context learning
- **Main interactive visual:** Scaling plot: sliders for N and D, with loss on a log scale and the compute cost shown. A second plot of a task score that jumps at a size.
- **Worked example or numerical:** Training compute ≈ 6 N D. A 7 B model on 140 B tokens: 6 × 7×10⁹ × 140×10⁹ = 5.88×10²¹ FLOPs. Chinchilla's rule of thumb is about 20 tokens per parameter.
- **Linked practical:** None directly.
- **Read with:** Kaplan et al. 2020; Hoffmann et al. 2022; Wei et al. 2022; Schaeffer et al. 2023 (the counter-argument)
- **Exam questions:**
  - [1] What is an emergent ability?
  - [2] What did the Chinchilla study change?
  - [3 num] Training compute from N and D.
  - [5] Explain scaling laws and the debate about emergent abilities.

### L11. Where LLMs go wrong: bias and hallucination

- **Syllabus topics:** Limitations of LLMs (bias, hallucination)
- **Story beat:** The helper invents a return policy that Meera never had, and assumes every tailor is a man.
- **Key words:** hallucination, intrinsic and extrinsic hallucination, grounding, bias, stereotype, training data bias, knowledge cut-off
- **Main interactive visual:** Fact checker: the model's answer is shown with each claim marked as supported or not by the store's policy page.
- **Worked example or numerical:** Out of 50 answers checked against the policy page, 7 contain an unsupported claim: hallucination rate 7 / 50 = 14%.
- **Linked practical:** 2.6 Prompt engineering (grounded prompts)
- **Read with:** SLP3 ch 7, ch 8; Chakraborthy (limitations)
- **Exam questions:**
  - [1] Define hallucination.
  - [2] Two sources of bias in LLMs.
  - [3] Two ways to reduce hallucination.
  - [5] Explain the limitations of LLMs with examples.

### L12. Teaching a model new tricks: fine-tuning, instruction tuning, RLHF

- **Syllabus topics:** Fine-tuning approaches (full fine-tuning, feature extraction), instruction tuning, overview of RLHF
- **Story beat:** The base model writes polite essays when customers want a one-line answer. Riya must teach it to follow instructions in Meera's style.
- **Key words:** pre-training, fine-tuning, full fine-tuning, feature extraction, frozen weights, classification head, instruction tuning, SFT, reward model, preference pairs, RLHF, PPO
- **Main interactive visual:** Freeze map: a stack of layers where students tap to freeze or train, and the trainable-parameter count updates. RLHF pipeline in three clickable stages.
- **Worked example or numerical:** Feature extraction on BERT-base with a 2-class head trains only 768 × 2 + 2 = 1,538 parameters. Full fine-tuning with Adam in fp32 needs about 16 bytes per parameter: 7 B × 16 ≈ 112 GB (rule of thumb; mixed precision changes this).
- **Linked practical:** 2.2 Fine-tuning with Trainer API
- **Read with:** SLP3 ch 8 (Post-training); Ouyang et al. 2022
- **Exam questions:**
  - [1] What is instruction tuning?
  - [2] Full fine-tuning vs feature extraction.
  - [3 num] Trainable parameters of a classification head.
  - [7] Explain the three stages of RLHF with a diagram.

### L13. Fine-tuning on a budget: PEFT

- **Syllabus topics:** Parameter-efficient fine-tuning (adapters, LoRA, prefix tuning, prompt tuning)
- **Story beat:** Riya has one free Colab GPU. Full fine-tuning will not fit. She needs to train a tiny add-on instead.
- **Key words:** PEFT, adapter, bottleneck, LoRA, rank r, A and B matrices, alpha, merging, prefix tuning, prompt tuning, soft prompt
- **Main interactive visual:** LoRA matrix: a big frozen square W and two thin trainable strips A and B; a rank slider shows the parameter count fall. Side-by-side of the four PEFT methods.
- **Worked example or numerical:** LoRA with r = 8 on a 4096 × 4096 matrix trains 2 × 4096 × 8 = 65,536 parameters instead of 16,777,216: about 0.39%. Prompt tuning with 20 virtual tokens of size 768 trains 15,360 parameters.
- **Linked practical:** 2.4 LoRA with the PEFT library, 2.5 Full fine-tuning vs PEFT
- **Read with:** Hu et al. 2021 (LoRA); Houlsby et al. 2019 (adapters); Li and Liang 2021; Lester et al. 2021
- **Exam questions:**
  - [1] What is the rank r in LoRA?
  - [2] Prefix tuning vs prompt tuning.
  - [3 num] LoRA trainable parameters and percentage.
  - [7] Explain adapters, LoRA, prefix tuning and prompt tuning, and compare them.

### L14. Smaller and lighter: SLMs and quantization

- **Syllabus topics:** Small language models (SLMs) vs LLMs, quantization and model compression concepts
- **Story beat:** Meera's shop laptop has no big GPU. Can the helper run there?
- **Key words:** SLM, LLM, memory footprint, fp32, fp16, int8, 4-bit, quantization, scale, zero point, pruning, model compression
- **Main interactive visual:** Memory calculator: choose model size and precision and see the GB needed against a phone, a laptop and a T4 GPU. Quantizer: round a row of weights to 8 levels and see the error.
- **Worked example or numerical:** A 7 B model needs about 7×10⁹ × 2 bytes = 14 GB in fp16, 7 GB in 8-bit and 3.5 GB in 4-bit (weights only).
- **Linked practical:** 2.7 Small language models locally with 8-bit and 4-bit inference
- **Read with:** Raschka; Alammar and Grootendorst; Dettmers et al. 2022
- **Exam questions:**
  - [1] Define quantization.
  - [2] SLM vs LLM.
  - [3 num] Memory needed for a model at a given precision.
  - [5] Explain model compression methods: quantization and pruning.

### L15. A teacher and a student; cloud or your own machine

- **Syllabus topics:** Distillation basics, API-based model usage vs local deployment
- **Story beat:** Riya trains a small student model from a large teacher, then decides: pay per message to a hosted API, or run it on the shop's own machine?
- **Key words:** knowledge distillation, teacher, student, soft targets, temperature, DistilBERT, API, tokens billed, latency, privacy, local deployment
- **Main interactive visual:** Temperature slider: the teacher's probabilities soften as T rises. Decision board comparing API and local on cost, privacy, latency and upkeep.
- **Worked example or numerical:** Teacher logits [4, 1, 0]: at T = 1 softmax ≈ [0.936, 0.047, 0.017]; at T = 4 ≈ [0.543, 0.257, 0.200]. The softer targets carry more about which wrong answers are close.
- **Linked practical:** 2.6 Hosted inference APIs, 2.7 Local models
- **Read with:** Hinton et al. 2015; Sanh et al. 2019 (DistilBERT)
- **Exam questions:**
  - [1] What is a soft target?
  - [2] Two reasons to run a model locally.
  - [3 num] Softmax with temperature.
  - [5] Compare API-based use and local deployment.

### L16. Responsible LLMs

- **Syllabus topics:** Ethical and responsible LLMs: understanding biases in LLMs, transparency and explainability, responsible use, safeguarding your language model
- **Story beat:** Before the helper goes live, Meera asks: will it treat every customer fairly, can we explain its answers, and can someone trick it?
- **Key words:** fairness, bias audit, transparency, explainability, model card, attribution, responsible use, prompt injection, jailbreak, guardrail, data leakage, red teaming
- **Main interactive visual:** Red-team game: students try safe example attacks on a mock helper and see which guardrail stops each one. Model card builder.
- **Worked example or numerical:** Case study instead of a numerical: a bias audit of 100 completions shows 72 assume a male tailor. Students propose fixes.
- **Linked practical:** 2.9 Mini project (add a safety section)
- **Read with:** SLP3 ch 10 (Interpretability, partly written); Chakraborthy (ethics)
- **Exam questions:**
  - [1] What is prompt injection?
  - [2] Two ways to make an LLM more transparent.
  - [3] Write a short model card for a given model.
  - [7] Explain how to build and safeguard a responsible LLM application.

## Practicals

### 484P Unit 1 · Working with Transformers using Hugging Face (credit 1, 7 notebooks)

| # | Practical | Form | Theory from | Plan |
|---|---|---|---|---|
| 1.1 | Hugging Face ecosystem and loading pretrained models | Colab | L6, L9 | transformers, datasets and tokenizers; load a model and tokenizer; run the pipeline API on three tasks. |
| 1.2 | Tokenization and encoding in practice | Colab | L1, L8 | Compare BPE, WordPiece and SentencePiece tokenizers; input_ids, attention_mask, padding, truncation. |
| 1.3 | Text classification with pretrained models | Colab | L9 | Sentiment and zero-shot classification on store reviews; the same task with the pipeline and by hand, to compare pipelines with manual model use. |
| 1.4 | Named entity recognition | Colab | L9 | Token classification; group sub-word tokens into entities; find names, places and products in orders. |
| 1.5 | Question answering systems | Colab | L4, L9 | Extractive QA over the store's policy text; answer span and score. |
| 1.6 | Text generation with causal models | Colab | L8 | Greedy, beam search, temperature, top-k and top-p on a small GPT-style model. |
| 1.7 | Inspecting model outputs and attention | Colab | L2, L4, L5, L7 | Logits, hidden states and attention weights; heat maps per head. |

### 484P Unit 2 · Fine-tuning, PEFT and efficient NLP systems (credit 2, 9 notebooks)

| # | Practical | Form | Theory from | Plan |
|---|---|---|---|---|
| 2.1 | Dataset preparation and preprocessing | Colab | L12 | Load, clean, split and tokenize with datasets.map; data collators. |
| 2.2 | Fine-tuning with the Trainer API | Colab | L12 | Fine-tune DistilBERT for review sentiment on a free T4 GPU. |
| 2.3 | Evaluation metrics for NLP tasks | Colab | L11, L12 | Accuracy, precision, recall, F1, confusion matrix; seqeval for NER; ROUGE and BLEU; perplexity. |
| 2.4 | LoRA with the PEFT library | Colab | L13 | Wrap a model with LoRA, train, count trainable parameters, merge the adapter. |
| 2.5 | Full fine-tuning vs PEFT | Colab | L12, L13 | Same task both ways: trainable parameters, GPU memory, time and accuracy in one table. |
| 2.6 | Prompt engineering basics and hosted inference APIs | Colab | L11, L15 | Zero-shot, few-shot and grounded prompts; call a hosted model through an API with each student's own free token. |
| 2.7 | Small language models locally, 8-bit and 4-bit inference | Colab | L14, L15 | Load a small model in 8-bit and 4-bit with bitsandbytes; compare memory, speed and output. Needs a Colab GPU. |
| 2.8 | Deploying a simple NLP application | Colab | L15 | Gradio app around the fine-tuned classifier; optional Hugging Face Space. |
| 2.9 | Mini project: chatbot, classifier or domain-specific model | Colab + report | L16 and all | Students pick one, for example the store helper; includes a short model card and safety notes. Spans more than one lab. |

## Points to check

- Syllabus check: every topic phrase in both syllabi is placed in a lecture or a practical above. Nothing is dropped.
- Credits differ between documents. The DCN syllabus page says PG-C-DSC-422, 4 credits, and you confirmed this. The programme scheme page in the NLP file lists Advanced NLP as CC-414 (4) and CC-415 P (4), and DCN as DSC-M-DTSC-244 T and P (2 + 2). I have followed what you told me: DCN 4 credits; NLP 2 theory + 2 practical.
- DCN practical 3.2 repeats 3.1 in the syllabus. I plan bit stuffing there. Please confirm or tell me the intended practical.
- The NLP theory syllabus cites SLP3 chapters 7, 8 and 10. The current SLP3 draft (Aug 2026) has renumbered chapters: 7 is Transformers and pretraining, 8 is Post-training, 10 is Interpretability. I cite chapters by title so the reference stays right if the numbering changes again.
- Emergent abilities are debated: Wei et al. 2022 report them; Schaeffer et al. 2023 argue some are an effect of the metric. Lecture 10 teaches both sides.
- Book section numbers for Forouzan and Tanenbaum are chapter-level from memory, not checked against the printed books.
- Story names (Meera, Riya) and story beats are new and can be changed.
- Every number in the worked examples was rechecked in Python today.
