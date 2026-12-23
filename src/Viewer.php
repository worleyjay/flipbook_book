<?php

namespace Drupal\flipbook_book;

use Drupal\Core\Cache\CacheableMetadata;
use Drupal\file\FileInterface;
use Drupal\media\MediaInterface;

/**
 * Shared rendering for all Flipbook Book plugins.
 */
final class Viewer {

  const MAX_BYTES = 26214400;

  /**
   * Finds the actual source field of a file-based media type.
   */
  public static function media(MediaInterface $media): array {
    $cache = CacheableMetadata::createFromObject($media);
    $access = $media->access('view', NULL, TRUE);
    $cache->addCacheableDependency($access);
    $build = [];
    if ($access->isAllowed()) {
      $type = \Drupal::entityTypeManager()->getStorage('media_type')->load($media->bundle());
      if ($type) {
        $cache->addCacheableDependency($type);
        $definition = $media->getSource()->getSourceFieldDefinition($type);
        if ($definition && $definition->getType() === 'file' && $media->hasField($definition->getName())) {
          $field = $media->get($definition->getName());
          $field_access = $field->access('view', NULL, TRUE);
          $cache->addCacheableDependency($field_access);
          if ($field_access->isAllowed()) {
            foreach ($field->referencedEntities() as $delta => $file) {
              if ($file instanceof FileInterface) {
                $build[$delta] = self::file($file);
              }
            }
          }
        }
      }
    }
    $cache->applyTo($build);
    return $build;
  }

  /**
   * Builds a viewer without bypassing Drupal entity or file access.
   */
  public static function file(FileInterface $file): array {
    $cache = CacheableMetadata::createFromObject($file);
    $access = $file->access('view', NULL, TRUE);
    $download = $file->access('download', NULL, TRUE);
    $cache->addCacheableDependency($access)->addCacheableDependency($download);
    $build = [];
    if ($access->isAllowed() && $download->isAllowed()) {
      $extension = strtolower(pathinfo($file->getFilename(), PATHINFO_EXTENSION));
      $libraries = [
        'docx' => ['word', 'mammoth.browser.min.js'],
        'xlsx' => ['excel', 'xlsx.full.min.js'],
      ];
      $path = \Drupal::service('extension.list.module')->getPath('flipbook_book');
      $available = isset($libraries[$extension]) && $file->getSize() <= self::MAX_BYTES &&
        is_readable(DRUPAL_ROOT . '/' . $path . '/assets/' . $libraries[$extension][1]);
      $build = [
        '#theme' => 'flipbook_book_viewer',
        '#filename' => $file->getFilename(),
        '#file_url' => \Drupal::service('file_url_generator')->generateString($file->getFileUri()),
        '#file_type' => $extension,
        '#available' => $available,
        '#attached' => ['library' => ['flipbook_book/viewer']],
      ];
      if ($available) {
        $build['#attached']['library'][] = 'flipbook_book/' . $libraries[$extension][0];
      }
    }
    $cache->applyTo($build);
    return $build;
  }

}
