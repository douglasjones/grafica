<?php

namespace Tests\Unit;

use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use Tests\TestCase;

/**
 * Pacote 1A — medida do item: `forSnapshot()` (drift) × `forConfiguration()`.
 *
 * A resolução tem **duas** portas e uma só aritmética:
 *
 * - `forConfiguration()` (`linha > configuração > ausente`) é a execução de
 *   hoje;
 * - `forSnapshot()` lê o bloco **congelado** e **não consulta a configuração**.
 *
 * Este artefato existe porque a diferença entre as duas é exatamente o defeito
 * `A-01` (TAREFA 6 §6): o `drift` usava a segunda porta e comparava o snapshot
 * com uma geometria que podia não ser a dele. Sem banco e sem fixture — a
 * classe é pura —, o que se prova aqui é o contrato da resolução e a
 * **ausência de fallback**.
 */
class QuoteItemMeasureResolverTest extends TestCase
{
    /**
     * `T-MR-01` — o bloco congelado manda: medidas e procedência vêm dele.
     *
     * A área **não** é copiada do bloco: é derivada de largura × altura pela
     * mesma conta do presenter (0,9000 × 0,5000 = 0,4500), o que garante que
     * uma área gravada fora de sincronia nunca vire segunda verdade.
     */
    public function test_t_mr_01_bloco_congelado_e_lido_como_esta(): void
    {
        $resolver = new QuoteItemMeasureResolver();

        $measures = $resolver->forSnapshot([
            'width_m' => '1.5000',
            'height_m' => '0.5000',
            'area_m2' => '9.9999',
            'source' => QuoteItemMeasureResolver::SOURCE_LINE,
        ]);

        $this->assertSame('1.5000', $measures['width_m']);
        $this->assertSame('0.5000', $measures['height_m']);
        $this->assertSame('0.7500', $measures['area_m2'], 'A área é derivada do par congelado, não copiada.');
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $measures['source']);
    }

    /**
     * `T-MR-02` — bloco **legado** (sem `source`) continua válido.
     *
     * A procedência publicada é `configuration`: era a única origem possível
     * quando o bloco foi gravado, e ela é **lida**, nunca inferida do valor — o
     * par abaixo (`1,5000`) não veio de uma configuração de `0,9000`, e mesmo
     * assim a procedência não vira `line` (mesma regra de `T-LM-07`).
     *
     * Um valor fora do vocabulário cai na mesma leitura, e não em `none`.
     */
    public function test_t_mr_02_bloco_legado_sem_source_le_como_configuration(): void
    {
        $resolver = new QuoteItemMeasureResolver();

        $legacy = $resolver->forSnapshot(['width_m' => '1.5000', 'height_m' => '0.5000']);

        $this->assertSame('1.5000', $legacy['width_m']);
        $this->assertSame('0.7500', $legacy['area_m2']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_CONFIGURATION, $legacy['source']);

        $invalid = $resolver->forSnapshot([
            'width_m' => '0.9000',
            'height_m' => '0.5000',
            'source' => 'configuration-editada',
        ]);

        $this->assertSame(QuoteItemMeasureResolver::SOURCE_CONFIGURATION, $invalid['source']);
        $this->assertSame('0.4500', $invalid['area_m2']);
    }

    /**
     * `T-MR-03` — bloco **vazio** não herda a medida vigente: sem fallback.
     *
     * Este é o contrato que o `drift` passou a depender. A mesma empresa, a
     * mesma configuração: `forConfiguration()` devolve `0,9000 × 0,5000`, e
     * `forSnapshot([])` — ou `null`, quando a coluna trouxer o bloco ausente —
     * devolve **nada**. Se o modo congelado caísse na configuração, o `drift` de
     * um snapshot sem geometria passaria a acusar desvio no dia em que alguém
     * medisse a configuração, e o snapshot nunca voltaria a ficar limpo.
     *
     * A ausência é propagada como `null` nos três campos — nunca `0`, que seria
     * uma área legítima e silenciosa.
     */
    public function test_t_mr_03_bloco_vazio_nao_cai_na_configuracao(): void
    {
        $resolver = new QuoteItemMeasureResolver();

        $configuration = new QuoteItemConfiguration();
        $configuration->forceFill([
            'id' => 1,
            'width_m' => '0.9000',
            'height_m' => '0.5000',
        ]);

        $current = $resolver->forConfiguration($configuration);

        $this->assertSame('0.9000', $current['width_m']);
        $this->assertSame('0.4500', $current['area_m2']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_CONFIGURATION, $current['source']);

        foreach ([null, [], ['width_m' => null, 'height_m' => null, 'area_m2' => null]] as $frozen) {
            $snapshot = $resolver->forSnapshot($frozen);

            $this->assertNull($snapshot['width_m'], 'O bloco vazio não herda a largura vigente.');
            $this->assertNull($snapshot['height_m']);
            $this->assertNull($snapshot['area_m2']);
        }
    }

    /**
     * `T-MR-04` — medida congelada é normalizada no contrato de 4 casas.
     *
     * O escritor grava strings já normalizadas (`0.9000`), mas o bloco é JSON
     * gravado por versões diferentes do produto: um número (`0.9`) continua
     * sendo lido como `0.9000`, sem `float` e sem arredondar a segunda casa.
     */
    public function test_t_mr_04_medida_congelada_e_normalizada_em_quatro_casas(): void
    {
        $resolver = new QuoteItemMeasureResolver();

        $measures = $resolver->forSnapshot(['width_m' => 0.9, 'height_m' => '0.5000']);

        $this->assertSame('0.9000', $measures['width_m']);
        $this->assertSame('0.5000', $measures['height_m']);
        $this->assertSame('0.4500', $measures['area_m2']);
    }

    /**
     * `T-MR-05` — par completo: as três medidas saem resolvidas e a área exigida
     * é a mesma do bloco (uma conta, duas portas).
     *
     * `measure()` é a porta usada pela avaliação (`measure_field` de §4.5) e
     * devolve **exatamente** o que `measures()` publica — se divergissem, a
     * regra por área e o bloco de prova do número falariam de geometrias
     * diferentes. Campo `null` e campo fora do vocabulário devolvem `null` (o
     * chamador trata como "sem medida"); a lista fechada é do cadastro.
     */
    public function test_t_mr_05_par_completo_resolve_as_tres_medidas(): void
    {
        $resolver = new QuoteItemMeasureResolver();

        $measures = $resolver->measures('0.9000', '0.5000');

        $this->assertSame([
            CostRuleVocabulary::MEASURE_WIDTH => '0.9000',
            CostRuleVocabulary::MEASURE_HEIGHT => '0.5000',
            CostRuleVocabulary::MEASURE_AREA => '0.4500',
        ], $measures);

        $this->assertSame('0.9000', $resolver->measure(CostRuleVocabulary::MEASURE_WIDTH, '0.9000', '0.5000'));
        $this->assertSame('0.5000', $resolver->measure(CostRuleVocabulary::MEASURE_HEIGHT, '0.9000', '0.5000'));
        $this->assertSame('0.4500', $resolver->measure(CostRuleVocabulary::MEASURE_AREA, '0.9000', '0.5000'));
        $this->assertSame('0.4500', $resolver->requireArea('0.9000', '0.5000', 'AREA-01'));

        $this->assertNull($resolver->measure(null, '0.9000', '0.5000'), 'Campo nulo não é medida.');
        $this->assertNull($resolver->measure('depth_m', '0.9000', '0.5000'), 'Campo fora do vocabulário não é medida.');
    }

    /**
     * `T-MR-06` — sem par, a área é `null` e a regra por área recusa (§11.1).
     *
     * `requireArea()` é a única porta que **falha** em vez de devolver `null`:
     * uma regra que consome por geometria não pode ser aplicada sem geometria,
     * e o contrato não assume 1 m², não assume medida padrão e não ignora a
     * regra — a configuração está incompleta e a mensagem diz isso, com o
     * rótulo da regra.
     */
    public function test_t_mr_06_sem_par_a_area_e_nula_e_a_regra_por_area_recusa(): void
    {
        $resolver = new QuoteItemMeasureResolver();

        $this->assertNull($resolver->measure(CostRuleVocabulary::MEASURE_AREA, null, null));
        $this->assertSame([
            CostRuleVocabulary::MEASURE_WIDTH => null,
            CostRuleVocabulary::MEASURE_HEIGHT => null,
            CostRuleVocabulary::MEASURE_AREA => null,
        ], $resolver->measures(null, null));

        try {
            $resolver->requireArea(null, null, 'AREA-01');
            $this->fail('Regra por área sem largura e altura precisa ser recusada.');
        } catch (ItemConfigurationException $exception) {
            $this->assertSame(ItemCostCodes::MEASURE_MISSING, $exception->itemCostCode());
            $this->assertSame('measures', $exception->field());
            $this->assertSame(
                'Informe largura e altura: a regra AREA-01 consome por área.',
                $exception->getMessage()
            );
        }
    }

    /**
     * `T-MR-07` — par **incompleto** recusa igual, e zero **não** é ausência.
     *
     * Área exige as **duas** medidas: só largura ou só altura é o mesmo
     * `measure_missing` do par vazio. Já `0` é uma medida declarada — a área
     * resultante é `0.0000`, não `null`; quem decide se isso é custo válido é a
     * regra de custo zero (`material.zero_cost`), não a resolução de medida.
     */
    public function test_t_mr_07_par_incompleto_recusa_e_zero_nao_e_ausencia(): void
    {
        $resolver = new QuoteItemMeasureResolver();

        foreach ([['0.9000', null], [null, '0.5000']] as [$width, $height]) {
            $this->assertNull($resolver->measure(CostRuleVocabulary::MEASURE_AREA, $width, $height));

            try {
                $resolver->requireArea($width, $height, 'AREA-02');
                $this->fail('Par incompleto precisa ser recusado: a área exige largura e altura.');
            } catch (ItemConfigurationException $exception) {
                $this->assertSame(ItemCostCodes::MEASURE_MISSING, $exception->itemCostCode());
                $this->assertStringContainsString('AREA-02', $exception->getMessage());
            }
        }

        $this->assertSame('0.0000', $resolver->measure(CostRuleVocabulary::MEASURE_AREA, '0.0000', '0.5000'));
        $this->assertSame('0.0000', $resolver->requireArea('0.0000', '0.5000', 'AREA-02'));
    }

    /**
     * `T-MR-08` — a área é arredondada em 4 casas, **meio para cima**, com a
     * mesma conta do presenter (`QuoteItemConfigurationPresenter::areaM2()`).
     *
     * `0,3000 × 0,3335 = 0,10005` → `0.1001` (truncar daria `0.1000`);
     * `1,1111 × 1,1111 = 1,23454321` → `1.2345`. É o número que o motor
     * multiplica pelo consumo por m² (`T-RL-26`), então a escala é contrato.
     */
    public function test_t_mr_08_area_e_arredondada_em_quatro_casas(): void
    {
        $resolver = new QuoteItemMeasureResolver();

        $this->assertSame('0.1001', $resolver->measure(CostRuleVocabulary::MEASURE_AREA, '0.3000', '0.3335'));
        $this->assertSame('1.2345', $resolver->measure(CostRuleVocabulary::MEASURE_AREA, '1.1111', '1.1111'));
        $this->assertSame('0.1001', $resolver->requireArea('0.3000', '0.3335', 'AREA-03'));
        $this->assertSame('0.1001', $resolver->measures('0.3000', '0.3335')[CostRuleVocabulary::MEASURE_AREA]);
    }
}
