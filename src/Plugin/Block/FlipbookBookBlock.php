<?php

namespace Drupal\flipbook_book\Plugin\Block;

use Drupal\Core\Block\BlockBase;
use Drupal\Core\Cache\CacheableMetadata;
use Drupal\Core\Form\FormStateInterface;
use Drupal\file\Entity\File;
use Drupal\media\Entity\Media;
use Drupal\flipbook_book\Viewer;

/**
 * Provides a placeable document flipbook.
 *
 * @Block(
 *   id = "flipbook_book_block",
 *   admin_label = @Translation("Flipbook Book"),
 *   category = @Translation("Media")
 * )
 */
class FlipbookBookBlock extends BlockBase {

  /**
   * {@inheritdoc}
   */
  public function defaultConfiguration() {
    return ['source' => 'media', 'mid' => 0, 'fid' => 0] + parent::defaultConfiguration();
  }

  /**
   * {@inheritdoc}
   */
  public function blockForm($form, FormStateInterface $form_state) {
    $form['source'] = [
      '#type' => 'radios',
      '#title' => $this->t('Document source'),
      '#options' => [
        'media' => $this->t('Existing Media document'),
        'upload' => $this->t('Upload a public file'),
      ],
      '#default_value' => $this->configuration['source'],
    ];
    $form['mid'] = [
      '#type' => 'entity_autocomplete',
      '#target_type' => 'media',
      '#title' => $this->t('Media document'),
      '#default_value' => $this->configuration['mid'] ? Media::load($this->configuration['mid']) : NULL,
      '#description' => $this->t('Select an existing Word or Excel media item if using Media.'),
    ];
    $form['fid'] = [
      '#type' => 'managed_file',
      '#title' => $this->t('Upload document'),
      '#upload_location' => 'public://flipbook-book/',
      '#upload_validators' => [
        'FileExtension' => ['extensions' => 'docx xlsx'],
        'FileSizeLimit' => ['fileLimit' => Viewer::MAX_BYTES],
      ],
      '#default_value' => $this->configuration['fid'] ? [$this->configuration['fid']] : [],
      '#description' => $this->t('Public .docx or .xlsx file, up to 25 MB. Do not upload confidential information.'),
    ];
    return $form;
  }

  /**
   * {@inheritdoc}
   */
  public function blockValidate($form, FormStateInterface $form_state) {
    if ($form_state->getValue('source') === 'media') {
      $media = Media::load((int) $form_state->getValue('mid'));
      $type = $media ? \Drupal::entityTypeManager()->getStorage('media_type')->load($media->bundle()) : NULL;
      $definition = $type ? $media->getSource()->getSourceFieldDefinition($type) : NULL;
      $file = $definition && $definition->getType() === 'file' ? $media->get($definition->getName())->entity : NULL;
      if (!$file || !in_array(strtolower(pathinfo($file->getFilename(), PATHINFO_EXTENSION)), ['docx', 'xlsx'], TRUE)) {
        $form_state->setError($form['mid'], $this->t('Select a media item containing a .docx or .xlsx file.'));
      }
    }
    elseif (empty($form_state->getValue('fid')[0])) {
      $form_state->setError($form['fid'], $this->t('Upload a Word or Excel document.'));
    }
  }

  /**
   * {@inheritdoc}
   */
  public function blockSubmit($form, FormStateInterface $form_state) {
    $source = $form_state->getValue('source');
    $this->configuration['source'] = $source;
    $this->configuration['mid'] = $source === 'media' ? (int) $form_state->getValue('mid') : 0;
    $this->configuration['fid'] = 0;
    if ($source === 'upload' && $file = File::load((int) $form_state->getValue('fid')[0])) {
      $file->setPermanent();
      $file->save();
      $this->configuration['fid'] = (int) $file->id();
    }
  }

  /**
   * {@inheritdoc}
   */
  public function build() {
    $build = [];
    if ($this->configuration['source'] === 'media' && $this->configuration['mid']) {
      $media = Media::load($this->configuration['mid']);
      $build = $media ? Viewer::media($media) : [];
    }
    elseif ($this->configuration['fid']) {
      $file = File::load($this->configuration['fid']);
      $build = $file ? Viewer::file($file) : [];
    }
    $cache = CacheableMetadata::createFromRenderArray($build);
    // Invalidate if an ID is imported before the referenced entity exists.
    $cache->addCacheTags(['media_list', 'file_list'])->applyTo($build);
    return $build;
  }

}
