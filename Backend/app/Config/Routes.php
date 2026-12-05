<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */
$routes->setAutoRoute(false);
$routes->get('/', static fn () => redirect()->to('/admin'));
$routes->get('api/v1/site', 'ContentApi::site');
$routes->get('api/v1/brand-icon', 'BrandIcon::index');
$routes->get('api/v1/routes', 'ContentApi::routes');
$routes->get('api/v1/price-list', 'PriceList::index');
$routes->get('api/v1/content/(:segment)', 'ContentApi::show/$1');
$routes->get('api/v1/comments/(:segment)', 'Comments::index/$1');
$routes->get('comments/token', 'Comments::token');
$routes->post('comments/(:segment)', 'Comments::create/$1');
$routes->get('requests/token', 'Comments::token');
$routes->post('requests', 'PublicRequests::create');
$routes->post('api/v1/analytics/visit', 'Analytics::visit');
$routes->resource('api/v1/intercity-pricing', ['controller' => 'IntercityPricingApi', 'format' => 'json']);
$routes->get('admin/login', 'AdminAuth::login');
$routes->post('admin/login', 'AdminAuth::authenticate');
$routes->group('admin', ['filter' => 'admin'], static function ($routes) {
    $routes->get('/', 'AdminContent::index');
    $routes->get('analytics', 'AdminAnalytics::index');
    $routes->get('price-list', 'PriceList::admin');
    $routes->get('price-list/(:num)', 'PriceList::edit/$1');
    $routes->post('price-list/(:num)', 'PriceList::save/$1');
    $routes->post('price-list/(:num)/delete', 'PriceList::delete/$1');
    $routes->get('requests', 'AdminRequests::index');
    $routes->get('requests/type/(:segment)', 'AdminRequests::index/$1');
    $routes->get('requests/(:num)', 'AdminRequests::show/$1');
    $routes->post('requests/(:num)', 'AdminRequests::save/$1');
    $routes->get('requests/(:num)/receipt', 'AdminRequests::download/$1');
    $routes->get('group/(:segment)', 'AdminContent::group/$1');
    $routes->get('sections/(:segment)', 'AdminContent::section/$1');
    $routes->post('sections/(:segment)', 'AdminContent::saveSection/$1');
    $routes->get('blog', 'AdminContent::listing/post');
    $routes->get('blog/comments', 'AdminComments::index');
    $routes->get('blog/comments/(:num)', 'AdminComments::show/$1');
    $routes->post('blog/comments/(:num)', 'AdminComments::save/$1');
    foreach(['categories'=>'category','tags'=>'tag'] as $path=>$type){
        $routes->get('blog/'.$path,'AdminTaxonomy::listing/'.$type);
        $routes->get('blog/'.$path.'/create','AdminTaxonomy::form/'.$type);
        $routes->get('blog/'.$path.'/(:num)','AdminTaxonomy::form/'.$type.'/$1');
        $routes->post('blog/'.$path.'/save','AdminTaxonomy::save/'.$type);
    }
    $routes->get('pages', 'AdminContent::listing/page');
    $routes->get('blog/create', 'AdminContent::createForm/post');
    $routes->get('pages/create', 'AdminContent::createForm/page');
    $routes->get('media', 'AdminContent::media');
    $routes->get('account', 'AdminContent::account');
    $routes->post('editor-upload', 'AdminContent::editorUpload');
    $routes->post('logout', 'AdminAuth::logout');
    $routes->post('password', 'AdminAuth::password');
    $routes->get('content/(:segment)', 'AdminContent::edit/$1');
    $routes->post('content/(:segment)', 'AdminContent::save/$1');
    $routes->post('create', 'AdminContent::create');
    $routes->post('upload', 'AdminContent::upload');
});
