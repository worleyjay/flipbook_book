<?php

namespace Drupal\flipbook_book\Plugin\Field\FieldFormatter;

use Drupal\Core\Field\FieldDefinitionInterface;
use Drupal\Core\Field\FieldItemListInterface;
use Drupal\Core\Field\Plugin\Field\FieldFormatter\EntityReferenceFormatterBase;
use Drupal\flipbook_book\Viewer;

/**
 * Displays file-based media references as flipbooks.
 *
 * @FieldFormatter(
 *   id = "flipbook_book_media_formatter",
 *   label = @Translation("Flipbook Book - Media Document"),
 *   field_types = {"entity_reference"}
 * )
 */
class MediaFlipbookFormatter extends EntityReferenceFormatterBase {

  /**
   * {@inheritdoc}
   */
  public static function isApplicable(FieldDefinitionInterface $field_definition) {
    return $field_definition->getSetting('target_type') === 'media';
  }

  /**
   * {@inheritdoc}
   */
  public function viewElements(FieldItemListInterface $items, $langcode) {
    $elements = [];
    foreach ($this->getEntitiesToView($items, $langcode) as $delta => $media) {
      $elements[$delta] = Viewer::media($media);
    }
    return $elements;
  }

}
